import asyncio
import json
import logging

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from core.event_bus import delete_queue, get_or_create_queue

router = APIRouter(prefix="/stream", tags=["stream"])
logger = logging.getLogger(__name__)


@router.get("/{session_id}")
async def stream_session(session_id: str):
    queue = get_or_create_queue(session_id)

    async def event_generator():
        try:
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"event: {event['type']}\ndata: {json.dumps(event)}\n\n"

                    if event["type"] == "done":
                        break
                except asyncio.TimeoutError:
                    yield f"event: heartbeat\ndata: {json.dumps({'type': 'heartbeat'})}\n\n"
        except asyncio.CancelledError:
            logger.info(f"SSE client disconnected for session {session_id}")
        finally:
            delete_queue(session_id)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
