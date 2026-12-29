import logging
import os
import subprocess
import tempfile
from pathlib import Path

from groq import AsyncGroq
from pydantic import BaseModel

logger = logging.getLogger(__name__)

SUPPORTED_AUDIO_FORMATS = {".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac"}
SUPPORTED_VIDEO_FORMATS = {".mp4", ".mov", ".webm", ".mkv", ".avi"}
SUPPORTED_FORMATS = SUPPORTED_AUDIO_FORMATS | SUPPORTED_VIDEO_FORMATS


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


def _validate_format(file_path: str) -> None:
    ext = Path(file_path).suffix.lower()
    if ext not in SUPPORTED_FORMATS:
        raise UnsupportedFormatError(f"Unsupported format '{ext}'.")


def _extract_video_audio(input_path: str) -> str:
    output_path = input_path.rsplit(".", 1)[0] + "_extracted.wav"
    result = subprocess.run(
        ["ffmpeg", "-y", "-i", input_path, "-vn", "-acodec", "pcm_s16le", output_path],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise TranscriptionError(f"Video audio extraction failed: {result.stderr}")
    return output_path


def _convert_to_mp3(input_path: str) -> str:
    output_path = input_path.rsplit(".", 1)[0] + "_converted.mp3"
    result = subprocess.run(
        ["ffmpeg", "-y", "-i", input_path, "-ar", "16000", "-ac", "1", "-b:a", "32k", output_path],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise TranscriptionError(f"ffmpeg conversion failed: {result.stderr}")
    return output_path


def _get_audio_duration(file_path: str) -> float | None:
    try:
        result = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                file_path,
            ],
            capture_output=True,
            text=True,
        )
        if result.returncode == 0 and result.stdout.strip():
            return round(float(result.stdout.strip()), 2)
    except Exception:
        pass
    return None


def _parse_segments(response) -> list[TranscriptSegment]:
    segments: list[TranscriptSegment] = []
    if hasattr(response, "segments") and response.segments:
        for i, seg in enumerate(response.segments):
            if isinstance(seg, dict):
                text = (seg.get("text") or "").strip()
                start = seg.get("start", i * 5.0)
                end = seg.get("end", (i + 1) * 5.0)
            else:
                text = (getattr(seg, "text", "") or "").strip()
                start = getattr(seg, "start", i * 5.0)
                end = getattr(seg, "end", (i + 1) * 5.0)
            if not text:
                continue
            segments.append(
                TranscriptSegment(
                    speaker="Speaker 1",
                    text=text,
                    start=round(float(start), 2),
                    end=round(float(end), 2),
                )
            )
    elif hasattr(response, "text") and response.text and response.text.strip():
        segments.append(
            TranscriptSegment(
                speaker="Speaker 1",
                text=response.text.strip(),
                start=0.0,
                end=0.0,
            )
        )
    return segments


class TranscriptionService:
    def __init__(self) -> None:
        self._client: AsyncGroq | None = None

    def _get_client(self) -> AsyncGroq:
        if self._client is None:
            api_key = os.getenv("GROQ_API_KEY")
            if not api_key:
                raise TranscriptionError("GROQ_API_KEY not set")
            self._client = AsyncGroq(api_key=api_key)
        return self._client

    async def _transcribe_path(self, file_path: str) -> list[TranscriptSegment]:
        client = self._get_client()
        size_mb = os.path.getsize(file_path) / (1024 * 1024)
        if size_mb > 25:
            raise TranscriptionError(
                f"File is {size_mb:.1f}MB. Max is 25MB. Try a shorter recording."
            )
        with open(file_path, "rb") as f:
            response = await client.audio.transcriptions.create(
                file=(Path(file_path).name, f),
                model="whisper-large-v3",
                response_format="verbose_json",
                timestamp_granularities=["segment"],
            )
        segments = _parse_segments(response)
        if not segments:
            raise EmptyAudioError("No speech detected.")
        return segments

    async def transcribe_file(
        self, file_path: str, is_video: bool = False
    ) -> list[TranscriptSegment]:
        _validate_format(file_path)
        if not os.path.exists(file_path) or os.path.getsize(file_path) == 0:
            raise EmptyAudioError("No speech detected.")

        ext = Path(file_path).suffix.lower()
        extracted_wav: str | None = None
        mp3_path: str | None = None
        try:
            source_audio = file_path
            if is_video or ext in SUPPORTED_VIDEO_FORMATS:
                extracted_wav = _extract_video_audio(file_path)
                source_audio = extracted_wav

            mp3_path = (
                source_audio
                if Path(source_audio).suffix.lower() == ".mp3"
                else _convert_to_mp3(source_audio)
            )
            return await self._transcribe_path(mp3_path)
        finally:
            if extracted_wav and os.path.exists(extracted_wav):
                os.remove(extracted_wav)
            if mp3_path and mp3_path != file_path and os.path.exists(mp3_path):
                os.remove(mp3_path)

    async def transcribe_chunk(
        self, audio_bytes: bytes, mime_type: str = "audio/webm", speaker: str = "Speaker 1"
    ) -> list[TranscriptSegment]:
        if not audio_bytes:
            return []
        clean_mime = mime_type.split(";", 1)[0].strip().lower()
        ext = {
            "audio/webm": ".webm",
            "video/webm": ".webm",
            "audio/ogg": ".ogg",
            "audio/wav": ".wav",
            "audio/x-wav": ".wav",
            "audio/mp4": ".mp4",
            "audio/mpeg": ".mp3",
            "audio/mp3": ".mp3",
        }.get(clean_mime, ".webm")
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name
        try:
            mp3_path = _convert_to_mp3(tmp_path)
            try:
                segments = await self._transcribe_path(mp3_path)
                for seg in segments:
                    seg.speaker = speaker
                return segments
            except EmptyAudioError:
                return []
            finally:
                if os.path.exists(mp3_path):
                    os.remove(mp3_path)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)


transcription_service = TranscriptionService()
