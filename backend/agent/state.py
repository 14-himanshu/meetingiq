import uuid
from typing import Annotated, Optional, TypedDict

from pydantic import BaseModel


class ActionItem(BaseModel):
    id: str = ""
    person: str
    task: str
    deadline: Optional[str] = None
    quote: str

    def model_post_init(self, __context) -> None:
        if not self.id:
            self.id = str(uuid.uuid4())


class Decision(BaseModel):
    id: str = ""
    decision_text: str
    made_by: Optional[str] = None
    quote: str

    def model_post_init(self, __context) -> None:
        if not self.id:
            self.id = str(uuid.uuid4())


class OpenQuestion(BaseModel):
    id: str = ""
    question_text: str
    raised_by: Optional[str] = None
    resolved: bool = False
    quote: str

    def model_post_init(self, __context) -> None:
        if not self.id:
            self.id = str(uuid.uuid4())


class NewExtractions(BaseModel):
    action_items: list[ActionItem] = []
    decisions: list[Decision] = []
    new_questions: list[OpenQuestion] = []
    resolved_question_ids: list[str] = []
    summary: str = ""


def merge_extractions(left: NewExtractions, right: NewExtractions) -> NewExtractions:
    if not left:
        return right
    if not right:
        return left
    return NewExtractions(
        action_items=[*left.action_items, *right.action_items],
        decisions=[*left.decisions, *right.decisions],
        new_questions=[*left.new_questions, *right.new_questions],
        resolved_question_ids=list(
            dict.fromkeys([*left.resolved_question_ids, *right.resolved_question_ids])
        ),
        summary=right.summary or left.summary,
    )


class MeetingState(TypedDict):
    session_id: str
    transcript_so_far: list[dict]
    new_segments: list[dict]
    action_items: list[ActionItem]
    decisions: list[Decision]
    open_questions: list[OpenQuestion]
    summary: str
    new_extractions: Annotated[NewExtractions, merge_extractions]
