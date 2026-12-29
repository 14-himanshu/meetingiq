import inspect
import logging
import os
import subprocess
import tempfile
from pathlib import Path

import faster_whisper.transcribe
import torch
import whisperx
from pydantic import BaseModel

logger = logging.getLogger(__name__)

SUPPORTED_FORMATS = {".mp3", ".mp4", ".wav", ".m4a", ".ogg", ".webm", ".flac"}
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base")
HF_TOKEN = os.getenv("HF_TOKEN")
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
COMPUTE_TYPE = "float16" if DEVICE == "cuda" else "int8"

if DEVICE == "cpu":
    # Workaround for torch 2.1.0 oneDNN/mkldnn SIGSEGV on linux/arm64 CPUs
    torch.backends.mkldnn.enabled = False
    torch.set_num_threads(1)


class TranscriptSegment(BaseModel):
    speaker: str
    text: str
    start: float
    end: float


class TranscriptionError(Exception):
    pass


class UnsupportedFormatError(TranscriptionError):
    pass


class EmptyAudioError(TranscriptionError):
    pass


class TranscriptionService:
    def __init__(self) -> None:
        self._model = None
        self._diarize_model = None

    def _load_model(self) -> None:
        if self._model is None:
            logger.info(f"Loading WhisperX model '{WHISPER_MODEL}' on {DEVICE}...")
            compat_options = {
                "multilingual": False,
                "max_new_tokens": None,
                "clip_timestamps": "0",
                "hallucination_silence_threshold": None,
                "hotwords": None,
            }
            valid_params = inspect.signature(
                faster_whisper.transcribe.TranscriptionOptions
            ).parameters
            asr_options = {k: v for k, v in compat_options.items() if k in valid_params}
            self._model = whisperx.load_model(
                WHISPER_MODEL,
                DEVICE,
                compute_type=COMPUTE_TYPE,
                language="en",
                asr_options=asr_options or None,
            )

    def _load_diarize_model(self) -> None:
        if self._diarize_model is None:
            if not HF_TOKEN:
                logger.warning(
                    "HF_TOKEN not set — diarization disabled. All speech = 'Speaker 1'."
                )
                return
            self._diarize_model = whisperx.DiarizationPipeline(
                use_auth_token=HF_TOKEN,
                device=DEVICE,
            )

    def _validate_format(self, file_path: str) -> None:
        ext = Path(file_path).suffix.lower()
        if ext not in SUPPORTED_FORMATS:
            raise UnsupportedFormatError(
                f"Unsupported format '{ext}'. Supported: {', '.join(sorted(SUPPORTED_FORMATS))}"
            )

    def _convert_to_wav(self, input_path: str) -> str:
        output_path = input_path.rsplit(".", 1)[0] + "_converted.wav"
        result = subprocess.run(
            ["ffmpeg", "-y", "-i", input_path, "-ar", "16000", "-ac", "1", output_path],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            raise TranscriptionError(f"ffmpeg conversion failed: {result.stderr}")
        return output_path

    def _normalize_speaker(self, raw_label: str, speaker_map: dict[str, str]) -> str:
        if raw_label not in speaker_map:
            speaker_map[raw_label] = f"Speaker {len(speaker_map) + 1}"
        return speaker_map[raw_label]

    def _run_pipeline(self, wav_path: str) -> list[TranscriptSegment]:
        self._load_model()
        self._load_diarize_model()

        audio = whisperx.load_audio(wav_path)
        if audio is None or len(audio) == 0:
            raise EmptyAudioError("No speech detected.")

        result = self._model.transcribe(audio, batch_size=16)

        if not result.get("segments"):
            raise EmptyAudioError("No speech detected.")

        try:
            align_model, metadata = whisperx.load_align_model(
                language_code=result["language"], device=DEVICE
            )
            result = whisperx.align(
                result["segments"],
                align_model,
                metadata,
                audio,
                DEVICE,
                return_char_alignments=False,
            )
        except Exception as e:
            logger.warning(f"Alignment failed (non-fatal): {e}")

        speaker_map: dict[str, str] = {}
        if self._diarize_model:
            try:
                diarize_segments = self._diarize_model(audio)
                result = whisperx.assign_word_speakers(diarize_segments, result)
            except Exception as e:
                logger.warning(f"Diarization failed (non-fatal): {e}")

        segments: list[TranscriptSegment] = []
        for seg in result["segments"]:
            raw_speaker = seg.get("speaker", "SPEAKER_00")
            speaker = self._normalize_speaker(raw_speaker, speaker_map)
            text = seg.get("text", "").strip()
            if not text:
                continue
            segments.append(
                TranscriptSegment(
                    speaker=speaker,
                    text=text,
                    start=round(float(seg.get("start", 0.0)), 2),
                    end=round(float(seg.get("end", 0.0)), 2),
                )
            )

        if not segments:
            raise EmptyAudioError("No speech detected.")

        return segments

    async def transcribe_file(self, file_path: str) -> list[TranscriptSegment]:
        self._validate_format(file_path)
        if not os.path.exists(file_path) or os.path.getsize(file_path) == 0:
            raise EmptyAudioError("Audio file is empty or missing.")

        wav_path: str | None = None
        try:
            wav_path = (
                file_path
                if Path(file_path).suffix.lower() == ".wav"
                else self._convert_to_wav(file_path)
            )
            return self._run_pipeline(wav_path)
        finally:
            if wav_path and wav_path != file_path and os.path.exists(wav_path):
                os.remove(wav_path)

    async def transcribe_chunk(
        self, audio_bytes: bytes, mime_type: str = "audio/webm"
    ) -> list[TranscriptSegment]:
        if not audio_bytes:
            return []

        ext_map = {
            "audio/webm": ".webm",
            "audio/ogg": ".ogg",
            "audio/wav": ".wav",
            "audio/x-wav": ".wav",
            "audio/mp4": ".mp4",
            "audio/mpeg": ".mp3",
            "audio/mp3": ".mp3",
        }
        ext = ext_map.get(mime_type, ".webm")

        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        try:
            wav_path = self._convert_to_wav(tmp_path)
            try:
                return self._run_pipeline(wav_path)
            except EmptyAudioError:
                return []
            finally:
                if os.path.exists(wav_path):
                    os.remove(wav_path)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)


transcription_service = TranscriptionService()
