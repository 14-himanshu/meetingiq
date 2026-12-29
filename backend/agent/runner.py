import logging
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from agent.graph import meeting_graph
from agent.state import ActionItem, Decision, MeetingState, NewExtractions, OpenQuestion
from models.session import (
    ActionItem as ActionItemModel,
    Decision as DecisionModel,
    OpenQuestion as OpenQuestionModel,
    Session as SessionModel,
    TranscriptLine,
)

logger = logging.getLogger(__name__)


async def load_session_state(session_id: uuid.UUID | str, db: AsyncSession) -> MeetingState:
    sid = uuid.UUID(str(session_id))

    result = await db.execute(
        select(TranscriptLine)
        .where(TranscriptLine.session_id == sid)
        .order_by(TranscriptLine.timestamp_seconds)
    )
    lines = result.scalars().all()
    transcript = [
        {"speaker": l.speaker_label, "text": l.text, "start": l.timestamp_seconds}
        for l in lines
    ]

    result = await db.execute(select(ActionItemModel).where(ActionItemModel.session_id == sid))
    action_items = [
        ActionItem(
            id=str(a.id),
            person=a.person or "",
            task=a.task,
            deadline=a.deadline,
            quote=a.quote or "",
        )
        for a in result.scalars().all()
    ]

    result = await db.execute(select(DecisionModel).where(DecisionModel.session_id == sid))
    decisions = [
        Decision(
            id=str(d.id),
            decision_text=d.decision_text,
            made_by=d.made_by,
            quote=d.quote or "",
        )
        for d in result.scalars().all()
    ]

    result = await db.execute(select(OpenQuestionModel).where(OpenQuestionModel.session_id == sid))
    questions = [
        OpenQuestion(
            id=str(q.id),
            question_text=q.question_text,
            raised_by=q.raised_by,
            resolved=q.resolved,
            quote=q.quote or "",
        )
        for q in result.scalars().all()
    ]

    return MeetingState(
        session_id=str(sid),
        transcript_so_far=transcript,
        new_segments=[],
        action_items=action_items,
        decisions=decisions,
        open_questions=questions,
        summary="",
        new_extractions=NewExtractions(),
    )


async def save_extractions(
    session_id: uuid.UUID | str, extractions: NewExtractions, db: AsyncSession
) -> None:
    sid = uuid.UUID(str(session_id))

    for item in extractions.action_items:
        db.add(
            ActionItemModel(
                id=uuid.uuid4(),
                session_id=sid,
                person=item.person,
                task=item.task,
                deadline=item.deadline,
                quote=item.quote,
            )
        )

    for decision in extractions.decisions:
        db.add(
            DecisionModel(
                id=uuid.uuid4(),
                session_id=sid,
                decision_text=decision.decision_text,
                made_by=decision.made_by,
                quote=decision.quote,
            )
        )

    for question in extractions.new_questions:
        db.add(
            OpenQuestionModel(
                id=uuid.uuid4(),
                session_id=sid,
                question_text=question.question_text,
                raised_by=question.raised_by,
                resolved=False,
                quote=question.quote,
            )
        )

    for qid in extractions.resolved_question_ids:
        try:
            q_uuid = uuid.UUID(str(qid))
        except ValueError:
            continue
        result = await db.execute(
            select(OpenQuestionModel).where(OpenQuestionModel.id == q_uuid)
        )
        q = result.scalar_one_or_none()
        if q:
            q.resolved = True

    if extractions.summary:
        session = await db.get(SessionModel, sid)
        if session:
            session.summary = extractions.summary

    await db.commit()


async def process_new_segments(
    session_id: uuid.UUID | str, new_segments: list[dict], db: AsyncSession
) -> NewExtractions:
    if not new_segments:
        return NewExtractions()
    try:
        state = await load_session_state(session_id, db)
        state["new_segments"] = new_segments
        result = await meeting_graph.ainvoke(state)
        extractions = result.get("new_extractions", NewExtractions())
        await save_extractions(session_id, extractions, db)
        return extractions
    except Exception as e:
        logger.error(f"Agent processing failed for session {session_id}: {e}")
        return NewExtractions()
