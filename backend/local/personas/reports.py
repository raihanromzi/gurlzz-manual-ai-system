"""Periodic reports (Task 18, F-43): monthly, quarterly and yearly.

Design (proposal, owner to confirm):
- The shared report carries two parts only: an overview written by Mr. Analytics from the period's
  "analysis" critiques, and the owner's diary mood numbers computed without a model.
- dr. Love's coaching ("owner_private" audience) is never an input, so it can't reach a report.
- Paused entirely while consent is not active (no model call, nothing written).
- No report when the period has no usable material (missing data is not zero data).
- One file per period, written once. A re-run returns the existing file.
"""

from __future__ import annotations

import calendar
import os
import re
from datetime import date
from typing import Iterable

from context import check_source, render_block
from critique import SYSTEM, ModelClient

MONTH = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")
QUARTER = re.compile(r"^(\d{4})-Q([1-4])$")
YEAR = re.compile(r"^(\d{4})$")
MIN_LOW, MIN_MODERATE, MIN_ADEQUATE = 3, 14, 28


class ReportError(ValueError):
    pass


def period_bounds(kind: str, key: str) -> tuple[str, str]:
    """Inclusive first and last day of the period, as YYYY-MM-DD."""
    if kind == "monthly" and (m := MONTH.match(key)):
        y, mo = int(m.group(1)), int(m.group(2))
        return f"{y:04d}-{mo:02d}-01", f"{y:04d}-{mo:02d}-{calendar.monthrange(y, mo)[1]:02d}"
    if kind == "quarterly" and (q := QUARTER.match(key)):
        y, qn = int(q.group(1)), int(q.group(2))
        first = (qn - 1) * 3 + 1
        last = first + 2
        return f"{y:04d}-{first:02d}-01", f"{y:04d}-{last:02d}-{calendar.monthrange(y, last)[1]:02d}"
    if kind == "yearly" and (y_ := YEAR.match(key)):
        y = int(y_.group(1))
        return f"{y:04d}-01-01", f"{y:04d}-12-31"
    raise ReportError(f"bad {kind} period: {key}")


def in_period(day: str, start: str, end: str) -> bool:
    return start <= day <= end


def mood_summary(entries: Iterable[dict], start: str, end: str) -> dict:
    """Mood numbers from the owner's diary. No model. Missing days are not zero."""
    scored = [e for e in entries if start <= e["date"] <= end and isinstance(e.get("mood"), int)]
    n = len(scored)
    confidence = "none" if n == 0 else "low" if n < MIN_MODERATE else "moderate" if n < MIN_ADEQUATE else "adequate"
    mean = round(sum(e["mood"] for e in scored) / n, 2) if n >= MIN_LOW else None
    return {"scored_days": n, "mean_mood": mean, "confidence": confidence}


def build_report(
    kind: str,
    key: str,
    *,
    analysis_critiques: Iterable[dict],
    diary_entries: Iterable[dict],
    client: ModelClient,
    consent_active: bool,
) -> dict:
    """Returns {"status": written|paused|no_data|failed, ...}. Writes nothing itself."""
    start, end = period_bounds(kind, key)
    if not consent_active:
        return {"status": "paused", "reason": "consent is not active"}
    critiques = [c for c in analysis_critiques if in_period(c["day"], start, end) and c.get("audience") == "analysis"]
    diary = list(diary_entries)
    mood = mood_summary(diary, start, end)
    if not critiques and mood["scored_days"] == 0:
        return {"status": "no_data", "period": key}
    overview = None
    if critiques:
        check_source("mr_analytics", "report")
        lines = [{"id": c["day"], "at": c["day"], "sender": "analysis", "text": c["text"]} for c in critiques]
        user = f"Period: {key} ({start} to {end})\n\n" + render_block("mr_analytics", lines)
        try:
            overview = client.complete(SYSTEM, user).strip()
        except Exception as exc:
            return {"status": "failed", "reason": type(exc).__name__, "period": key}
        if not overview or len(overview) > 4000:
            return {"status": "failed", "reason": "output_rejected", "period": key}
    return {
        "status": "written",
        "kind": kind,
        "period": key,
        "start": start,
        "end": end,
        "overview": overview,
        "critiques_used": len(critiques),
        "mood": mood,
    }


def render_markdown(report: dict) -> str:
    m = report["mood"]
    mean = "not shown (too few scored days)" if m["mean_mood"] is None else f"{m['mean_mood']} of 5"
    overview = report["overview"] or "No analysis critiques in this period."
    return (
        f"# {report['kind'].title()} report: {report['period']}\n\n"
        f"Period: {report['start']} to {report['end']}\n\n"
        f"## Overview\n\n{overview}\n\n"
        f"Sources: {report['critiques_used']} analysis critiques.\n\n"
        f"## Owner's mood (diary)\n\n"
        f"Mean: {mean}. Scored days: {m['scored_days']}. Confidence: {m['confidence']}.\n"
    )


def write_report(vault: str, report: dict) -> str | None:
    if report.get("status") != "written":
        return None
    folder = os.path.join(vault, "reports", report["kind"])
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"{report['period']}.md")
    if os.path.exists(path):
        return path
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        fh.write(render_markdown(report))
    os.replace(tmp, path)
    return path
