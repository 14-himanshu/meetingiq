import json
import logging
import os
import uuid
from collections.abc import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from agent.metadata import generate_meeting_tags, generate_meeting_title
from agent.runner import process_new_segments
from core.auth import get_current_user
from core.email_service import send_summary_email
from core.event_bus import publish, publish_done
from database import get_db
from models.session import (
    ActionItem,
    ChatMessage,
    Decision,
    OpenQuestion,
    Session,
    SessionStatus,
    TranscriptLine,
)
from schemas.session import (
    ActionItemRead,
    ActionItemUpdate,
    ChatRequest,
    EmailSummaryRequest,
    SearchResult,
    SessionCreate,
    SessionCreateResponse,
    SessionDetail,
    SessionRead,
    SessionUpdate,
)

router = APIRouter(prefix="/sessions", tags=["sessions"])
logger = logging.getLogger(__name__)


def _to_session_read(s: Session) -> SessionRead:
    unique_speakers = {line.speaker_label for line in s.transcript_lines}
    return SessionRead(
        id=s.id,
        title=s.title,
        created_at=s.created_at,
        duration_seconds=s.duration_seconds,
        status=s.status,
        summary=s.summary,
        tags=list(s.tags or []),
        speakers=dict(s.speakers or {}),
        action_item_count=len(s.action_items),
        completed_action_item_count=sum(1 for a in s.action_items if a.completed),
        decision_count=len(s.decisions),
        open_question_count=sum(1 for q in s.open_questions if not q.resolved),
        speaker_count=len(unique_speakers),
    )


def _to_session_detail(s: Session) -> SessionDetail:
    base = _to_session_read(s)
    return SessionDetail(
        **base.model_dump(),
        transcript_lines=list(s.transcript_lines),
        action_items=list(s.action_items),
        decisions=list(s.decisions),
        open_questions=list(s.open_questions),
        chat_messages=list(s.chat_messages),
    )


@router.post("", response_model=SessionCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: SessionCreate | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> SessionCreateResponse:
    data = payload or SessionCreate()
    session = Session(title=data.title, status=data.status, user_id=current_user)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return SessionCreateResponse(id=session.id)


@router.get("/search", response_model=list[SearchResult])
async def search_sessions(
    q: str = Query(..., min_length=1),
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> list[SearchResult]:
    query = q.strip()
    if not query:
        return []

    ts_query = func.plainto_tsquery("english", query)
    like_pattern = f"%{query}%"

    stmt = (
        select(Session)
        .where(Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
        )
        .order_by(Session.created_at.desc())
    )
    result = await db.execute(stmt)
    all_sessions = list(result.scalars().all())

    # Use PostgreSQL FTS on sessions + transcripts + action items to collect matching IDs
    fts_session_ids: set[uuid.UUID] = set()

    s_fts = await db.execute(
        select(Session.id).where(
            Session.user_id == current_user,
            or_(
                func.to_tsvector(
                    "english",
                    func.coalesce(Session.title, "") + " " + func.coalesce(Session.summary, ""),
                ).op("@@")(ts_query),
                Session.title.ilike(like_pattern),
                Session.summary.ilike(like_pattern),
            ),
        )
    )
    fts_session_ids.update(s_fts.scalars().all())

    t_fts = await db.execute(
        select(TranscriptLine.session_id)
        .join(Session, TranscriptLine.session_id == Session.id)
        .where(
            Session.user_id == current_user,
            or_(
                func.to_tsvector("english", func.coalesce(TranscriptLine.text, "")).op("@@")(
                    ts_query
                ),
                TranscriptLine.text.ilike(like_pattern),
            ),
        )
        .distinct()
    )
    fts_session_ids.update(t_fts.scalars().all())

    a_fts = await db.execute(
        select(ActionItem.session_id)
        .join(Session, ActionItem.session_id == Session.id)
        .where(
            Session.user_id == current_user,
            or_(
                func.to_tsvector("english", func.coalesce(ActionItem.task, "")).op("@@")(
                    ts_query
                ),
                ActionItem.task.ilike(like_pattern),
            ),
        )
        .distinct()
    )
    fts_session_ids.update(a_fts.scalars().all())

    q_lower = query.lower()
    results: list[SearchResult] = []
    for s in all_sessions:
        if s.id not in fts_session_ids:
            continue
        excerpt = s.summary or s.title
        match_type = "title"
        if s.summary and q_lower in s.summary.lower():
            excerpt = s.summary
            match_type = "summary"
        else:
            matched_line = next(
                (l.text for l in s.transcript_lines if q_lower in l.text.lower()), None
            )
            if matched_line:
                excerpt = matched_line
                match_type = "transcript"
            else:
                matched_action = next(
                    (a.task for a in s.action_items if q_lower in a.task.lower()), None
                )
                if matched_action:
                    excerpt = matched_action
                    match_type = "action_item"
        results.append(
            SearchResult(
                id=s.id,
                title=s.title,
                created_at=s.created_at,
                excerpt=excerpt[:220],
                match_type=match_type,
                tags=list(s.tags or []),
            )
        )
    return results


@router.get("", response_model=list[SessionRead])
async def list_sessions(
    tag: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> list[SessionRead]:
    stmt = (
        select(Session)
        .where(Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
            selectinload(Session.decisions),
            selectinload(Session.open_questions),
        )
        .order_by(Session.created_at.desc())
    )
    result = await db.execute(stmt)
    sessions = [_to_session_read(s) for s in result.scalars().all()]
    if tag:
        sessions = [s for s in sessions if tag in s.tags]
    return sessions


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> SessionDetail:
    stmt = (
        select(Session)
        .where(Session.id == session_id, Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
            selectinload(Session.decisions),
            selectinload(Session.open_questions),
            selectinload(Session.chat_messages),
        )
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return _to_session_detail(session)


@router.patch("/{session_id}", response_model=SessionRead)
async def update_session(
    session_id: uuid.UUID,
    payload: SessionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> SessionRead:
    stmt = (
        select(Session)
        .where(Session.id == session_id, Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
            selectinload(Session.decisions),
            selectinload(Session.open_questions),
        )
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    if payload.title is not None:
        session.title = payload.title.strip() or session.title
    if payload.status is not None:
        session.status = payload.status
    if payload.duration_seconds is not None:
        session.duration_seconds = payload.duration_seconds
    if payload.tags is not None:
        session.tags = payload.tags
    if payload.speakers is not None:
        session.speakers = payload.speakers

    await db.commit()
    await db.refresh(session)
    return _to_session_read(session)


@router.patch("/{session_id}/action-items/{item_id}", response_model=ActionItemRead)
async def toggle_action_item(
    session_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: ActionItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> ActionItemRead:
    session = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user)
    )
    if session.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    result = await db.execute(
        select(ActionItem).where(
            ActionItem.id == item_id, ActionItem.session_id == session_id
        )
    )
    item = result.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Action item not found")

    item.completed = payload.completed
    await db.commit()
    await db.refresh(item)
    return ActionItemRead.model_validate(item)


@router.post("/{session_id}/finalize")
async def finalize_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
):
    sid = str(session_id)
    stmt = (
        select(Session)
        .where(Session.id == session_id, Session.user_id == current_user)
        .options(selectinload(Session.transcript_lines))
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    segments = [
        {"speaker": l.speaker_label, "text": l.text, "start": l.timestamp_seconds}
        for l in session.transcript_lines
    ]
    if segments:
        await publish(sid, {"type": "analyzing"})
        extractions = await process_new_segments(session_id, segments, db)
        if extractions.summary:
            session.summary = extractions.summary
            await publish(sid, {"type": "summary", "text": extractions.summary})
            title = await generate_meeting_title(extractions.summary)
            tags = await generate_meeting_tags(extractions.summary)
            if title:
                session.title = title
                await publish(sid, {"type": "title_updated", "title": title})
            if tags:
                session.tags = tags
                await publish(sid, {"type": "tags_updated", "tags": tags})
        if session.transcript_lines and not session.duration_seconds:
            session.duration_seconds = round(
                max(l.timestamp_seconds for l in session.transcript_lines), 2
            )

    session.status = SessionStatus.done
    await db.commit()
    await publish_done(sid)
    return {"status": "done", "session_id": sid, "title": session.title, "tags": session.tags}


@router.post("/{session_id}/chat")
async def chat_with_meeting(
    session_id: uuid.UUID,
    payload: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
):
    stmt = (
        select(Session)
        .where(Session.id == session_id, Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
            selectinload(Session.decisions),
            selectinload(Session.open_questions),
            selectinload(Session.chat_messages),
        )
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    user_text = payload.message.strip()
    if not user_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    # Save user message
    user_msg = ChatMessage(
        id=uuid.uuid4(), session_id=session_id, role="user", content=user_text
    )
    db.add(user_msg)
    await db.commit()

    speakers = session.speakers or {}
    transcript_text = "\n".join(
        f"[{speakers.get(l.speaker_label, l.speaker_label)}] {l.text}"
        for l in session.transcript_lines
    )
    system_prompt = (
        "You are a concise, helpful meeting assistant. Answer questions about this meeting "
        "based strictly on the transcript and extracted notes below.\n\n"
        f"Title: {session.title}\n"
        f"Summary: {session.summary or 'N/A'}\n\n"
        f"Transcript:\n{transcript_text or '(empty)'}"
    )

    history = [SystemMessage(content=system_prompt)]
    for m in session.chat_messages[-10:]:
        if m.role == "user":
            history.append(HumanMessage(content=m.content))
        else:
            history.append(AIMessage(content=m.content))
    history.append(HumanMessage(content=user_text))

    async def event_generator() -> AsyncGenerator[str, None]:
        full_reply = ""
        try:
            llm = ChatGroq(
                model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
                temperature=0.2,
                streaming=True,
            )
            async for chunk in llm.astream(history):
                token = str(chunk.content or "")
                if token:
                    full_reply += token
                    yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"
        except Exception as e:
            logger.error("Chat streaming failed: %s", e)
            err = f"Sorry, I couldn't generate a response: {e}"
            full_reply = err
            yield f"data: {json.dumps({'type': 'token', 'content': err})}\n\n"

        if full_reply:
            assistant_msg = ChatMessage(
                id=uuid.uuid4(),
                session_id=session_id,
                role="assistant",
                content=full_reply,
            )
            db.add(assistant_msg)
            await db.commit()

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/{session_id}/send-email")
async def email_session_summary(
    session_id: uuid.UUID,
    payload: EmailSummaryRequest,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
):
    recipients = [r.strip() for r in payload.recipients if r.strip() and "@" in r]
    if not recipients:
        raise HTTPException(status_code=400, detail="Provide at least one valid email address.")

    stmt = (
        select(Session)
        .where(Session.id == session_id, Session.user_id == current_user)
        .options(
            selectinload(Session.action_items),
            selectinload(Session.decisions),
            selectinload(Session.open_questions),
        )
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    try:
        res = await send_summary_email(
            recipients=recipients,
            title=session.title,
            date_str=session.created_at.strftime("%B %d, %Y"),
            summary=session.summary or "",
            action_items=[
                {"person": a.person, "task": a.task, "deadline": a.deadline}
                for a in session.action_items
            ],
            decisions=[{"decision_text": d.decision_text} for d in session.decisions],
            open_questions=[
                {"question_text": q.question_text} for q in session.open_questions
            ],
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    return {"status": "sent", "recipients": recipients, "id": res.get("id")}


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> None:
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user)
    )
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    await db.delete(session)
    await db.commit()
