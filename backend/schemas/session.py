import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from models.session import SessionStatus


class TranscriptLineRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_id: uuid.UUID
    speaker_label: str
    text: str
    timestamp_seconds: float
    created_at: datetime


class ActionItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_id: uuid.UUID
    person: str | None = None
    task: str
    deadline: str | None = None
    quote: str | None = None
    created_at: datetime


class DecisionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_id: uuid.UUID
    decision_text: str
    made_by: str | None = None
    quote: str | None = None
    created_at: datetime


class OpenQuestionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_id: uuid.UUID
    question_text: str
    raised_by: str | None = None
    resolved: bool
    quote: str | None = None
    created_at: datetime


class SessionCreate(BaseModel):
    title: str = "Untitled Meeting"
    status: SessionStatus = SessionStatus.live


class SessionCreateResponse(BaseModel):
    id: uuid.UUID


class SessionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime
    duration_seconds: float | None = None
    status: SessionStatus


class SessionDetail(SessionRead):
    transcript_lines: list[TranscriptLineRead] = []
    action_items: list[ActionItemRead] = []
    decisions: list[DecisionRead] = []
    open_questions: list[OpenQuestionRead] = []
