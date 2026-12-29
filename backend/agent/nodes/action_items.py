import json
import logging
import os

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from agent.state import ActionItem, MeetingState, NewExtractions

logger = logging.getLogger(__name__)


def build_prompt(state: MeetingState) -> str:
    new_text = "\n".join(
        f"[{s['speaker']}] {s['text']}" for s in state["new_segments"]
    )
    existing = [item.model_dump() for item in state["action_items"]]
    return f"""New transcript segments:
{new_text}

Already extracted action items (do NOT duplicate):
{json.dumps(existing, indent=2)}

Extract any NEW action items from the new segments only.
Return a JSON array. Each object: person, task, deadline (null if not mentioned), quote.
The quote is the exact sentence that led to this extraction.
If no new action items, return [].
Return ONLY the JSON array, nothing else."""


async def extract_action_items(state: MeetingState) -> dict:
    if not state["new_segments"]:
        return {"new_extractions": NewExtractions()}
    llm = ChatGroq(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), temperature=0)
    try:
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="You are an expert meeting analyst. Extract action items. Always return valid JSON array only."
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
        items = [ActionItem(**i) for i in json.loads(raw)]
        return {"new_extractions": NewExtractions(action_items=items)}
    except Exception as e:
        logger.warning(f"Action item extraction failed: {e}")
        return {"new_extractions": NewExtractions()}
