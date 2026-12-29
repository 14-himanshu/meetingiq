import json
import logging
import os

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from agent.state import MeetingState, NewExtractions, OpenQuestion

logger = logging.getLogger(__name__)


def build_prompt(state: MeetingState) -> str:
    new_text = "\n".join(
        f"[{s['speaker']}] {s['text']}" for s in state["new_segments"]
    )
    existing = [q.model_dump() for q in state["open_questions"] if not q.resolved]
    return f"""New transcript segments:
{new_text}

Currently open questions (check if any were answered):
{json.dumps(existing, indent=2)}

Do two things:
1. Extract NEW open questions raised but not yet answered.
2. Check if any existing questions were answered — return their IDs.

Return this exact JSON format:
{{
  "new_questions": [{{"question_text": "...", "raised_by": "Speaker X or null", "quote": "..."}}],
  "resolved_ids": ["id1", "id2"]
}}
Return ONLY this JSON, nothing else."""


async def extract_questions(state: MeetingState) -> dict:
    if not state["new_segments"]:
        return {"new_extractions": NewExtractions()}
    llm = ChatGroq(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), temperature=0)
    try:
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="You are an expert meeting analyst. Track open questions. Always return valid JSON only."
                ),
                HumanMessage(content=build_prompt(state)),
            ]
        )
        raw = response.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()
        data = json.loads(raw)
        new_questions = [OpenQuestion(**q) for q in data.get("new_questions", [])]
        resolved_ids = data.get("resolved_ids", [])
        return {
            "new_extractions": NewExtractions(
                new_questions=new_questions,
                resolved_question_ids=resolved_ids,
            )
        }
    except Exception as e:
        logger.warning(f"Question extraction failed: {e}")
        return {"new_extractions": NewExtractions()}
