import json
import logging
import os

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

logger = logging.getLogger(__name__)


def _get_llm() -> ChatGroq:
    return ChatGroq(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), temperature=0)


async def generate_meeting_title(summary: str) -> str | None:
    if not summary or not os.getenv("GROQ_API_KEY"):
        return None
    try:
        llm = _get_llm()
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="You generate crisp meeting titles. Return only the title text with no quotes or punctuation."
                ),
                HumanMessage(
                    content=f"Generate a concise 5-word title for this meeting based on:\n{summary}"
                ),
            ]
        )
        title = str(response.content).strip().strip('"\'').strip(".")
        if not title:
            return None
        return title[:120]
    except Exception as e:
        logger.warning("Title generation failed: %s", e)
        return None


async def generate_meeting_tags(summary: str) -> list[str]:
    if not summary or not os.getenv("GROQ_API_KEY"):
        return []
    try:
        llm = _get_llm()
        response = await llm.ainvoke(
            [
                SystemMessage(
                    content="Return ONLY a JSON array of 3 short lowercase hyphenated tags (e.g. [\"product\",\"engineering\",\"weekly-sync\"])."
                ),
                HumanMessage(
                    content=f"Generate 3 topic tags for this meeting summary:\n{summary}"
                ),
            ]
        )
        raw = str(response.content).strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        parsed = json.loads(raw.strip())
        if isinstance(parsed, list):
            return [str(t).strip().lower().replace(" ", "-")[:32] for t in parsed[:3] if str(t).strip()]
        return []
    except Exception as e:
        logger.warning("Tag generation failed: %s", e)
        return []
