"""
Test the LangGraph agent.
Needs GROQ_API_KEY in .env
Run (from backend/ or inside container):
  python test_agent.py
"""
import asyncio
import os

from dotenv import load_dotenv

load_dotenv()

from agent.graph import meeting_graph  # noqa: E402
from agent.state import MeetingState, NewExtractions  # noqa: E402

SAMPLE_SEGMENTS = [
    {
        "speaker": "Speaker 1",
        "text": "We need to launch the dashboard by end of month.",
        "start": 0.0,
        "end": 5.2,
    },
    {
        "speaker": "Speaker 2",
        "text": "I can handle the frontend. Priya, can you do the backend API?",
        "start": 5.5,
        "end": 10.1,
    },
    {
        "speaker": "Speaker 3",
        "text": "Sure, I will have the API ready by Friday.",
        "start": 10.3,
        "end": 13.8,
    },
    {
        "speaker": "Speaker 1",
        "text": "We have decided to use PostgreSQL for the database.",
        "start": 14.0,
        "end": 17.5,
    },
    {
        "speaker": "Speaker 2",
        "text": "Who is handling the deployment pipeline?",
        "start": 18.0,
        "end": 20.3,
    },
]


async def main() -> None:
    if not os.getenv("GROQ_API_KEY"):
        print("ERROR: GROQ_API_KEY not set in .env")
        return

    print("Running agent on sample transcript...\n")
    state = MeetingState(
        session_id="test-session",
        transcript_so_far=[],
        new_segments=SAMPLE_SEGMENTS,
        action_items=[],
        decisions=[],
        open_questions=[],
        summary="",
        new_extractions=NewExtractions(),
    )

    result = await meeting_graph.ainvoke(state)
    extractions = result.get("new_extractions", NewExtractions())

    print("ACTION ITEMS:")
    for item in extractions.action_items:
        print(f"  - {item.person}: {item.task} (deadline: {item.deadline})")

    print("\nDECISIONS:")
    for d in extractions.decisions:
        print(f"  - {d.decision_text}")

    print("\nOPEN QUESTIONS:")
    for q in extractions.new_questions:
        print(f"  - {q.question_text}")

    print("\nSUMMARY:")
    print(f"  {extractions.summary}")


if __name__ == "__main__":
    asyncio.run(main())
