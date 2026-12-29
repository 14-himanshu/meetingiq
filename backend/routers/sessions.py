import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.auth import get_current_user
from database import get_db
from models.session import Session
from schemas.session import SessionCreate, SessionCreateResponse, SessionDetail, SessionRead

router = APIRouter(prefix="/sessions", tags=["sessions"])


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


@router.get("", response_model=list[SessionRead])
async def list_sessions(
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> list[Session]:
    result = await db.execute(
        select(Session)
        .where(Session.user_id == current_user)
        .order_by(Session.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
) -> Session:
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
    return session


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
