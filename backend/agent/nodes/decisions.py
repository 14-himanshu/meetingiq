import json
import logging
import os

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from agent.state import Decision, MeetingState, NewExtractions

logger = logging.getLogger(__name__)


def build_prompt(state: MeetingState) -> str:
    new_text = "\n".join(
        f"[{s['speaker']}] {s['text']}" for s in state["new_segments"]
    )
    existing = [d.model_dump() for d in state["decisions"]]
    return f"""New transcript segments:
{new_text}

Already extracted decisions (do NOT duplicate):
{json.dumps(existing, indent=2)}

Extract any NEW decisions — things the group agreed on or resolved.
Return a JSON array. Each object: decision_text, made_by (null if unclear), quote.
If no new decisions, return [].
Return ONLY the JSON array, nothing else."""


async def extract_decisions(state: MeetingState) -> dict:
    if not state["new_segments"]:
        return {"new_extractions": NewExtractions()}
    llm = ChatGroq(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), temperature=0)
    try:
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="You are an expert meeting analyst. Extract decisions. Always return valid JSON array only."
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
        decisions = [Decision(**d) for d in json.loads(raw)]
        return {"new_extractions": NewExtractions(decisions=decisions)}
    except Exception as e:
        logger.warning(f"Decision extraction failed: {e}")
        return {"new_extractions": NewExtractions()}
