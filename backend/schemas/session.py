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
    completed: bool = False
    created_at: datetime


class ActionItemUpdate(BaseModel):
    completed: bool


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


class ChatMessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_id: uuid.UUID
    role: str
    content: str
    created_at: datetime


class ChatRequest(BaseModel):
    message: str


class EmailSummaryRequest(BaseModel):
    recipients: list[str]


class SessionCreate(BaseModel):
    title: str = "Untitled Meeting"
    status: SessionStatus = SessionStatus.live


class SessionUpdate(BaseModel):
    title: str | None = None
    status: SessionStatus | None = None
    duration_seconds: float | None = None
    tags: list[str] | None = None
    speakers: dict[str, str] | None = None


class SessionCreateResponse(BaseModel):
    id: uuid.UUID


class SessionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime
    duration_seconds: float | None = None
    status: SessionStatus
    summary: str | None = None
    tags: list[str] = []
    speakers: dict[str, str] = {}
    action_item_count: int = 0
    completed_action_item_count: int = 0
    decision_count: int = 0
    open_question_count: int = 0
    speaker_count: int = 0


class SessionDetail(SessionRead):
    transcript_lines: list[TranscriptLineRead] = []
    action_items: list[ActionItemRead] = []
    decisions: list[DecisionRead] = []
    open_questions: list[OpenQuestionRead] = []
    chat_messages: list[ChatMessageRead] = []


class SearchResult(BaseModel):
    id: uuid.UUID
    title: str
    created_at: datetime
    excerpt: str
    match_type: str
    tags: list[str] = []
