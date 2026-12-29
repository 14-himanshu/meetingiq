from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.auth import get_current_user
from database import get_db
from models.session import Session

router = APIRouter(prefix="/analytics", tags=["analytics"])

STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "will", "would", "could", "should",
    "about", "into", "their", "they", "them", "been", "being", "also", "more",
    "some", "than", "then", "when", "what", "which", "while", "where", "over",
    "after", "before", "meeting", "team", "discussed", "overall", "focus",
    "next", "steps", "key", "new", "use", "using", "set", "end",
}


@router.get("")
async def get_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: str = Depends(get_current_user),
):
    stmt = (
        select(Session)
        .where(Session.user_id == current_user)
        .options(
            selectinload(Session.transcript_lines),
            selectinload(Session.action_items),
        )
        .order_by(Session.created_at.asc())
    )
    result = await db.execute(stmt)
    sessions = list(result.scalars().all())

    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    week_ago = now - timedelta(days=7)

    total_meetings = len(sessions)
    meetings_this_month = sum(1 for s in sessions if s.created_at >= month_start)

    durations = [s.duration_seconds for s in sessions if s.duration_seconds]
    total_duration_seconds = sum(durations)
    avg_duration_seconds = round(total_duration_seconds / len(durations), 1) if durations else 0.0

    # Weekly meetings bar chart (last 6 weeks)
    weekly_counts: dict[str, int] = {}
    for w in range(5, -1, -1):
        start = (now - timedelta(weeks=w)).date()
        label = start.strftime("%b %d")
        weekly_counts[label] = 0
    for s in sessions:
        days_ago = (now - s.created_at).days
        if 0 <= days_ago < 42:
            bucket = days_ago // 7
            label = (now - timedelta(weeks=bucket)).date().strftime("%b %d")
            if label in weekly_counts:
                weekly_counts[label] += 1
    meetings_by_week = [{"week": k, "meetings": v} for k, v in weekly_counts.items()]

    # Action items created vs completed
    total_action_items = 0
    completed_action_items = 0
    action_items_this_week = 0
    speaker_counter: Counter[str] = Counter()
    word_counter: Counter[str] = Counter()
    daily_counts: Counter[str] = Counter()

    for s in sessions:
        daily_counts[s.created_at.date().isoformat()] += 1
        for a in s.action_items:
            total_action_items += 1
            if a.completed:
                completed_action_items += 1
            if a.created_at >= week_ago:
                action_items_this_week += 1
        for line in s.transcript_lines:
            display = (s.speakers or {}).get(line.speaker_label, line.speaker_label)
            speaker_counter[display] += 1
        if s.summary:
            for raw in s.summary.lower().split():
                word = "".join(ch for ch in raw if ch.isalpha())
                if len(word) >= 4 and word not in STOPWORDS:
                    word_counter[word] += 1

    # 90-day heatmap
    heatmap = []
    for d in range(89, -1, -1):
        day = (now - timedelta(days=d)).date().isoformat()
        heatmap.append({"date": day, "count": daily_counts.get(day, 0)})

    top_speakers = [
        {"speaker": name, "lines": count}
        for name, count in speaker_counter.most_common(6)
    ]
    topic_words = [
        {"word": word, "count": count}
        for word, count in word_counter.most_common(24)
    ]

    return {
        "total_meetings": total_meetings,
        "meetings_this_month": meetings_this_month,
        "action_items_this_week": action_items_this_week,
        "total_hours_recorded": round(total_duration_seconds / 3600, 2),
        "avg_duration_seconds": avg_duration_seconds,
        "meetings_by_week": meetings_by_week,
        "action_items": {
            "total": total_action_items,
            "completed": completed_action_items,
            "pending": max(total_action_items - completed_action_items, 0),
        },
        "heatmap": heatmap,
        "top_speakers": top_speakers,
        "topic_words": topic_words,
    }
