import logging
import os
import tempfile
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from agent.metadata import generate_meeting_tags, generate_meeting_title
from agent.runner import process_new_segments
from core.event_bus import publish, publish_done
from database import get_db
from models.session import Session, SessionStatus, TranscriptLine
from transcription.whisperx_runner import (
    EmptyAudioError,
    TranscriptionError,
    UnsupportedFormatError,
    _get_audio_duration,
    transcription_service,
)

router = APIRouter(prefix="/audio", tags=["audio"])
logger = logging.getLogger(__name__)

AUDIO_MIME_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/ogg",
    "audio/webm",
    "audio/flac",
    "audio/aac",
}
VIDEO_MIME_TYPES = {
    "video/mp4",
    "video/quicktime",
    "video/webm",
    "video/x-matroska",
    "video/x-msvideo",
}
SUPPORTED_MIME_TYPES = AUDIO_MIME_TYPES | VIDEO_MIME_TYPES
MAX_FILE_SIZE = 500 * 1024 * 1024


@router.post("/{session_id}/upload")
async def upload_audio(
    session_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    sid = str(session_id)

    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Max 500MB.")

    clean_mime = (file.content_type or "").split(";", 1)[0].strip().lower()
    ext = os.path.splitext(file.filename or "audio.mp3")[1].lower() or ".mp3"
    is_video = clean_mime in VIDEO_MIME_TYPES or ext in {".mp4", ".mov", ".webm", ".mkv", ".avi"}

    if clean_mime not in SUPPORTED_MIME_TYPES and ext not in {
        ".mp3",
        ".wav",
        ".m4a",
        ".ogg",
        ".flac",
        ".aac",
        ".mp4",
        ".mov",
        ".webm",
        ".mkv",
        ".avi",
    }:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file type. Upload an audio or video file.",
        )

    if not contents:
        await publish(sid, {"type": "error", "message": "No speech detected in this recording."})
        await publish_done(sid)
        raise HTTPException(status_code=422, detail="No speech detected.")

    session.status = SessionStatus.processing
    await db.commit()

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(contents)
        tmp_path = tmp.name

    await publish(
        sid,
        {"type": "processing_started", "is_video": is_video},
    )

    try:
        duration = _get_audio_duration(tmp_path)
        if duration is not None:
            session.duration_seconds = duration
            await db.commit()
        segments = await transcription_service.transcribe_file(tmp_path, is_video=is_video)
    except UnsupportedFormatError as e:
        session.status = SessionStatus.done
        await db.commit()
        await publish(sid, {"type": "error", "message": str(e)})
        await publish_done(sid)
        raise HTTPException(status_code=415, detail=str(e))
    except EmptyAudioError:
        session.status = SessionStatus.done
        await db.commit()
        await publish(sid, {"type": "error", "message": "No speech detected in this recording."})
        await publish_done(sid)
        raise HTTPException(status_code=422, detail="No speech detected.")
    except TranscriptionError as e:
        session.status = SessionStatus.done
        await db.commit()
        await publish(sid, {"type": "error", "message": f"Transcription failed: {str(e)}"})
        await publish_done(sid)
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    segment_dicts = []
    for seg in segments:
        db.add(
            TranscriptLine(
                id=uuid.uuid4(),
                session_id=session_id,
                speaker_label=seg.speaker,
                text=seg.text,
                timestamp_seconds=seg.start,
            )
        )
        segment_dicts.append(
            {
                "speaker": seg.speaker,
                "text": seg.text,
                "start": seg.start,
                "end": seg.end,
            }
        )
        await publish(
            sid,
            {
                "type": "transcript",
                "speaker": seg.speaker,
                "text": seg.text,
                "start": seg.start,
            },
        )

    await db.commit()

    await publish(sid, {"type": "analyzing"})
    extractions = await process_new_segments(session_id, segment_dicts, db)

    for item in extractions.action_items:
        await publish(
            sid,
            {
                "type": "action_item",
                "id": item.id,
                "person": item.person,
                "task": item.task,
                "deadline": item.deadline,
                "quote": item.quote,
                "completed": False,
            },
        )

    for decision in extractions.decisions:
        await publish(
            sid,
            {
                "type": "decision",
                "id": decision.id,
                "decision_text": decision.decision_text,
                "made_by": decision.made_by,
                "quote": decision.quote,
            },
        )

    for question in extractions.new_questions:
        await publish(
            sid,
            {
                "type": "question",
                "id": question.id,
                "question_text": question.question_text,
                "raised_by": question.raised_by,
                "resolved": False,
            },
        )

    if extractions.summary:
        await publish(sid, {"type": "summary", "text": extractions.summary})
        new_title = await generate_meeting_title(extractions.summary)
        new_tags = await generate_meeting_tags(extractions.summary)
        session = await db.get(Session, session_id)
        if session:
            session.summary = extractions.summary
            if new_title:
                session.title = new_title
                await publish(sid, {"type": "title_updated", "title": new_title})
            if new_tags:
                session.tags = new_tags
                await publish(sid, {"type": "tags_updated", "tags": new_tags})
            session.status = SessionStatus.done
            await db.commit()
    else:
        session = await db.get(Session, session_id)
        if session:
            session.status = SessionStatus.done
            await db.commit()

    await publish_done(sid)

    return {
        "session_id": sid,
        "segments_count": len(segments),
        "status": "processed",
    }


@router.post("/{session_id}/chunk")
async def upload_chunk(
    session_id: uuid.UUID,
    file: UploadFile = File(...),
    speaker: str = Form("Speaker 1"),
    offset_seconds: float = Form(0.0),
    db: AsyncSession = Depends(get_db),
):
    sid = str(session_id)

    session = await db.get(Session, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    contents = await file.read()
    mime_type = file.content_type or "audio/webm"

    segments = await transcription_service.transcribe_chunk(
        contents, mime_type, speaker=speaker
    )
    if not segments:
        return {"session_id": sid, "segments": []}

    segment_dicts = []
    for seg in segments:
        ts = round(offset_seconds + seg.start, 2)
        db.add(
            TranscriptLine(
                id=uuid.uuid4(),
                session_id=session_id,
                speaker_label=seg.speaker,
                text=seg.text,
                timestamp_seconds=ts,
            )
        )
        segment_dicts.append(
            {
                "speaker": seg.speaker,
                "text": seg.text,
                "start": ts,
                "end": round(offset_seconds + seg.end, 2),
            }
        )
        await publish(
            sid,
            {
                "type": "transcript",
                "speaker": seg.speaker,
                "text": seg.text,
                "start": ts,
            },
        )

    await db.commit()

    extractions = await process_new_segments(session_id, segment_dicts, db)

    for item in extractions.action_items:
        await publish(
            sid,
            {
                "type": "action_item",
                "id": item.id,
                "person": item.person,
                "task": item.task,
                "deadline": item.deadline,
                "quote": item.quote,
                "completed": False,
            },
        )
    for decision in extractions.decisions:
        await publish(
            sid,
            {
                "type": "decision",
                "id": decision.id,
                "decision_text": decision.decision_text,
                "made_by": decision.made_by,
                "quote": decision.quote,
            },
        )
    for question in extractions.new_questions:
        await publish(
            sid,
            {
                "type": "question",
                "id": question.id,
                "question_text": question.question_text,
                "raised_by": question.raised_by,
                "resolved": False,
            },
        )
    if extractions.summary:
        await publish(sid, {"type": "summary", "text": extractions.summary})

    return {"session_id": sid, "segments_count": len(segments)}
