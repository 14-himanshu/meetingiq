"""
Test WhisperX integration.
Before running: download a sample audio file
  curl -L "https://www2.cs.uic.edu/~i101/SoundFiles/preamble10.wav" -o /tmp/test.wav
Then run (from backend/ or inside container):
  python test_transcription.py
"""
import asyncio

from transcription.whisperx_runner import (
    EmptyAudioError,
    UnsupportedFormatError,
    transcription_service,
)


async def main() -> None:
    print("Test 1: Valid audio file")
    try:
        segments = await transcription_service.transcribe_file("/tmp/test.wav")
        print(f"  Got {len(segments)} segments")
        for s in segments[:3]:
            print(f"  [{s.speaker}] {s.start}s: {s.text}")
    except EmptyAudioError:
        print("  No speech detected (expected for music/silence)")
    except Exception as e:
        print(f"  ERROR: {e}")

    print("\nTest 2: Unsupported format")
    try:
        await transcription_service.transcribe_file("/tmp/fake.xyz")
    except UnsupportedFormatError as e:
        print(f"  Correctly rejected: {e}")

    print("\nTest 3: Empty chunk (silence)")
    result = await transcription_service.transcribe_chunk(b"", "audio/webm")
    print(f"  Empty chunk returned: {result} (expected [])")


if __name__ == "__main__":
    asyncio.run(main())
