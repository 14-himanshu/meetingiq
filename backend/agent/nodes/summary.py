import logging
import os

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from agent.state import MeetingState, NewExtractions

logger = logging.getLogger(__name__)


def build_prompt(state: MeetingState) -> str:
    all_text = "\n".join(
        f"[{s['speaker']}] {s['text']}"
        for s in state["transcript_so_far"] + state["new_segments"]
    )
    current = state.get("summary", "")
    return f"""Current summary:
{current or "(none yet)"}

Full transcript:
{all_text}

Write an updated rolling summary in 3-4 sentences.
Focus on topics discussed and progress made — not on listing tasks.
Return only the summary text, nothing else."""


async def update_summary(state: MeetingState) -> dict:
    if not state["new_segments"]:
        return {"new_extractions": NewExtractions()}
    llm = ChatGroq(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), temperature=0)
    try:
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="You are an expert meeting analyst. Write concise meeting summaries."
                ),
                HumanMessage(content=build_prompt(state)),
            ]
        )
        summary_text = response.content.strip()
        return {"new_extractions": NewExtractions(summary=summary_text)}
    except Exception as e:
        logger.warning(f"Summary update failed: {e}")
        return {"new_extractions": NewExtractions()}
