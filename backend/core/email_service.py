import html
import logging
import os

import httpx

logger = logging.getLogger(__name__)


def build_summary_html(
    title: str,
    date_str: str,
    summary: str,
    action_items: list[dict],
    decisions: list[dict],
    open_questions: list[dict],
) -> str:
    safe_title = html.escape(title)
    safe_date = html.escape(date_str)
    safe_summary = html.escape(summary or "No summary generated.")

    action_items_parts = []
    for a in action_items:
        person = html.escape(str(a.get("person") or "Unassigned"))
        task = html.escape(str(a.get("task") or ""))
        deadline = a.get("deadline")
        deadline_html = (
            f' <span style="color:#64748b;">(Due: {html.escape(str(deadline))})</span>'
            if deadline
            else ""
        )
        action_items_parts.append(
            f'<li style="margin-bottom:8px;"><strong>{person}</strong> — {task}{deadline_html}</li>'
        )
    actions_html = "".join(action_items_parts) or '<li style="color:#64748b;">No action items</li>'

    decisions_html = "".join(
        f'<li style="margin-bottom:8px;">{html.escape(str(d.get("decision_text") or ""))}</li>'
        for d in decisions
    ) or '<li style="color:#64748b;">No decisions recorded</li>'

    questions_html = "".join(
        f'<li style="margin-bottom:8px;">{html.escape(str(q.get("question_text") or ""))}</li>'
        for q in open_questions
    ) or '<li style="color:#64748b;">No open questions</li>'

    return f"""<!doctype html>
<html>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0a0f1e;color:#e2e8f0;padding:32px;">
    <div style="max-width:600px;margin:0 auto;background:#111827;border:1px solid #1e293b;border-radius:16px;padding:32px;">
      <div style="display:flex;align-items:center;margin-bottom:24px;">
        <span style="font-size:20px;font-weight:700;color:#ffffff;">MeetingIQ</span>
      </div>
      <h1 style="font-size:22px;font-weight:700;color:#ffffff;margin:0 0 4px;">{safe_title}</h1>
      <p style="font-size:13px;color:#94a3b8;margin:0 0 24px;">{safe_date}</p>
      <div style="background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px;margin-bottom:24px;">
        <h2 style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#a78bfa;margin:0 0 8px;">Summary</h2>
        <p style="font-size:14px;line-height:1.6;color:#cbd5e1;margin:0;">{safe_summary}</p>
      </div>
      <h2 style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#60a5fa;margin:0 0 10px;">Action Items</h2>
      <ul style="font-size:14px;line-height:1.5;color:#e2e8f0;padding-left:20px;margin:0 0 24px;">{actions_html}</ul>
      <h2 style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#34d399;margin:0 0 10px;">Decisions</h2>
      <ul style="font-size:14px;line-height:1.5;color:#e2e8f0;padding-left:20px;margin:0 0 24px;">{decisions_html}</ul>
      <h2 style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#fbbf24;margin:0 0 10px;">Open Questions</h2>
      <ul style="font-size:14px;line-height:1.5;color:#e2e8f0;padding-left:20px;margin:0 0 24px;">{questions_html}</ul>
      <p style="font-size:12px;color:#64748b;margin:24px 0 0;border-top:1px solid #1e293b;padding-top:16px;">Sent by MeetingIQ — AI Meeting Intelligence</p>
    </div>
  </body>
</html>"""


async def send_summary_email(
    recipients: list[str],
    title: str,
    date_str: str,
    summary: str,
    action_items: list[dict],
    decisions: list[dict],
    open_questions: list[dict],
) -> dict:
    api_key = os.getenv("RESEND_API_KEY")
    if not api_key:
        raise RuntimeError("RESEND_API_KEY is not configured on the server.")

    from_email = os.getenv("RESEND_FROM_EMAIL", "MeetingIQ <onboarding@resend.dev>")
    html_body = build_summary_html(
        title, date_str, summary, action_items, decisions, open_questions
    )

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_email,
                "to": recipients,
                "subject": f"Meeting Summary: {title}",
                "html": html_body,
            },
        )
    if resp.status_code >= 400:
        logger.error("Resend API error %s: %s", resp.status_code, resp.text)
        raise RuntimeError(f"Email delivery failed ({resp.status_code}): {resp.text}")
    return resp.json()
