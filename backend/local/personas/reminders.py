"""Local reminders (Task 17, F-44). Dashboard-only mechanism (owner decision, 2026-12-06).

- Nightly diary reminder: 21:00 local time. Owner's data, so it is not paused by a stop.
- Biweekly export reminder: every 14 days from an anchor date, 10:00 local time. It is about her
  chats, so it runs only when consent is active AND the owner has switched it on (`enabled`).
- Retries: a missed reminder is retried at +1 h and +2 h, then dropped. Nothing is retried forever.
- Text is fixed. No name, chat line, photo or caption can reach a reminder, because the text is
  taken from these constants only.
Standard library only.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

DIARY_TEXT = "Diary: take two minutes to write today's entry."
EXPORT_TEXT = "Export: time to export her chat by hand (text only) and upload it in the dashboard."
RETRY_GAP = timedelta(hours=1)  # each retry comes one hour after the previous attempt
MAX_RETRIES = 2
EXPORT_PERIOD_DAYS = 14
DIARY_AT = time(21, 0)
EXPORT_AT = time(10, 0)


@dataclass(frozen=True)
class Reminder:
    kind: str  # "diary" or "export"
    due: datetime  # timezone-aware
    text: str
    attempt: int = 0  # 0 = first, 1 and 2 = retries


def _local(d: date, at: time, tz: ZoneInfo) -> datetime:
    return datetime.combine(d, at, tzinfo=tz)


def next_diary(now: datetime, tz: ZoneInfo) -> datetime:
    local = now.astimezone(tz)
    candidate = _local(local.date(), DIARY_AT, tz)
    return candidate if candidate >= local else _local(local.date() + timedelta(days=1), DIARY_AT, tz)


def next_export(now: datetime, tz: ZoneInfo, anchor: date) -> datetime:
    """Every 14 days from `anchor`, at EXPORT_AT local time. The first one on or after now."""
    local = now.astimezone(tz)
    if local.date() < anchor:
        return _local(anchor, EXPORT_AT, tz)
    periods = (local.date() - anchor).days // EXPORT_PERIOD_DAYS
    due = _local(anchor + timedelta(days=periods * EXPORT_PERIOD_DAYS), EXPORT_AT, tz)
    if due < local:  # this period's slot has passed: take the next one
        due = _local(anchor + timedelta(days=(periods + 1) * EXPORT_PERIOD_DAYS), EXPORT_AT, tz)
    return due


def retry(reminder: Reminder) -> Reminder | None:
    """The next attempt after a missed one, or None when retries are used up."""
    if reminder.attempt >= MAX_RETRIES:
        return None
    return Reminder(
        reminder.kind,
        reminder.due + RETRY_GAP,
        reminder.text,
        reminder.attempt + 1,
    )


def due_now(
    now: datetime,
    *,
    tz: ZoneInfo,
    export_anchor: date,
    consent_active: bool,
    export_enabled: bool,
    last_sent: dict[str, datetime],
) -> list[Reminder]:
    """Reminders whose time has come and that were not already sent for that due time."""
    out: list[Reminder] = []
    diary_due = next_diary(now, tz) - timedelta(days=1)  # the most recent 21:00 at or before now
    if diary_due <= now and last_sent.get("diary") != diary_due:
        out.append(Reminder("diary", diary_due, DIARY_TEXT))
    if consent_active and export_enabled:
        last = last_export_slot(now, tz, export_anchor)
        if last is not None and last_sent.get("export") != last:
            out.append(Reminder("export", last, EXPORT_TEXT))
    return out


def last_export_slot(now: datetime, tz: ZoneInfo, anchor: date) -> datetime | None:
    """The most recent export slot at or before `now`, or None if none has come yet.

    Exact by construction: a slot equal to `now` counts as due, and no slot is ever reported
    from an earlier period (the bug that re-sent a reminder at exactly 10:00:00, F-54).
    """
    local = now.astimezone(tz)
    days = (local.date() - anchor).days
    if days < 0:
        return None
    periods = days // EXPORT_PERIOD_DAYS
    slot = _local(anchor + timedelta(days=periods * EXPORT_PERIOD_DAYS), EXPORT_AT, tz)
    if slot > local:
        if periods == 0:
            return None
        slot = _local(anchor + timedelta(days=(periods - 1) * EXPORT_PERIOD_DAYS), EXPORT_AT, tz)
    return slot
