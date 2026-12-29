import asyncio
from typing import Optional

# session_id -> asyncio.Queue
_queues: dict[str, asyncio.Queue] = {}


def get_or_create_queue(session_id: str) -> asyncio.Queue:
    sid = str(session_id)
    if sid not in _queues:
        _queues[sid] = asyncio.Queue()
    return _queues[sid]


def get_queue(session_id: str) -> Optional[asyncio.Queue]:
    return _queues.get(str(session_id))


def delete_queue(session_id: str) -> None:
    _queues.pop(str(session_id), None)


async def publish(session_id: str, event: dict) -> None:
    queue = get_or_create_queue(str(session_id))
    await queue.put(event)


async def publish_done(session_id: str) -> None:
    await publish(str(session_id), {"type": "done"})
