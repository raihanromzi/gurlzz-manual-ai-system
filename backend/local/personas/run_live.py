"""Runs the persona jobs once against a vault folder through 9router (Tasks 15, 16, 18, F-82).

Usage (synthetic data only, until the privacy and security review is closed):
  python3 run_live.py --vault DIR --env-file FILE --day YYYY-MM-DD --month YYYY-MM \
      --her NAME --owner NAME --consent active [--interest NAME=term1,term2 ...] [--out DIR]

- Reads DIR/chats/normalized/*.jsonl. Writes critiques, the monthly report, and the analysis
  files under --out (default: DIR). Prints statuses and counts only, never text.
- Refuses any vault path named hermes-vault: the real vault is not a target of this runner.
- Without `--consent active` every job pauses and no model call is made.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import sys

from analysis import interest_progress, personality_map
from critique import critique_day, write_critique
from reports import build_report, write_report
from router_client import NineRouterClient, load_key


def read_records(vault: str) -> list[dict]:
    records: list[dict] = []
    for path in sorted(glob.glob(os.path.join(vault, "chats", "normalized", "*.jsonl"))):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line:
                    records.append(json.loads(line))
    return records


def read_saved_critiques(out: str) -> list[dict]:
    """Analysis critiques already saved in the folder, one per day. Reports read these, so a period
    covers every saved day, not only the day this run wrote."""
    found = []
    for path in sorted(glob.glob(os.path.join(out, "critiques", "analysis", "*.md"))):
        name = os.path.basename(path)
        with open(path, encoding="utf-8") as fh:
            found.append({"day": name[:10], "audience": "analysis", "text": fh.read().strip()})
    return found


def parse_report(value: str) -> tuple[str, str]:
    kind, _, key = value.partition(":")
    if kind not in ("monthly", "quarterly", "yearly") or not key:
        raise argparse.ArgumentTypeError("use monthly:YYYY-MM, quarterly:YYYY-Qn or yearly:YYYY")
    return kind, key


def parse_interest(value: str) -> tuple[str, list[str]]:
    name, _, terms = value.partition("=")
    words = [t.strip() for t in terms.split(",") if t.strip()]
    if not name or not words:
        raise argparse.ArgumentTypeError("use NAME=term1,term2")
    return name, words


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--vault", required=True)
    ap.add_argument("--env-file", required=True)
    ap.add_argument("--day", required=True)
    ap.add_argument("--month", required=True)
    ap.add_argument("--her", required=True)
    ap.add_argument("--owner", required=True)
    ap.add_argument("--consent", choices=["active", "paused"], default="paused")
    ap.add_argument("--interest", type=parse_interest, action="append", default=[])
    ap.add_argument(
        "--report",
        type=parse_report,
        action="append",
        default=[],
        help="monthly:YYYY-MM, quarterly:YYYY-Qn or yearly:YYYY (default: monthly for --month)",
    )
    ap.add_argument("--out")
    args = ap.parse_args(argv)

    vault = os.path.abspath(args.vault)
    if "hermes-vault" in vault.split(os.sep):
        print("refused: this runner does not write to the real vault", file=sys.stderr)
        return 2
    out = os.path.abspath(args.out or vault)
    consent = args.consent == "active"
    client = NineRouterClient(load_key(args.env_file))
    records = read_records(vault)
    print(f"records read: {len(records)}")

    statuses: dict[str, str] = {}
    analysis_critiques = read_saved_critiques(out)
    for kind in ("her_chats", "own_messages"):
        result = critique_day(
            client, kind, args.day, records, consent_active=consent, owner_sender=args.owner
        )
        statuses[f"critique:{kind}"] = result["status"]
        if result["status"] == "written":
            write_critique(out, result)
            if result["audience"] == "analysis":
                analysis_critiques = [c for c in analysis_critiques if c["day"] != result["day"]]
                analysis_critiques.append(result)

    reports = args.report or [("monthly", args.month)]
    for kind, key in reports:
        report = build_report(
            kind,
            key,
            analysis_critiques=analysis_critiques,
            diary_entries=[],
            client=client,
            consent_active=consent,
        )
        statuses[f"report:{kind}:{key}"] = report["status"]
        if report["status"] == "written":
            write_report(out, report)

    analysis_dir = os.path.join(out, "analysis")
    os.makedirs(analysis_dir, exist_ok=True)
    if args.interest:
        series = interest_progress(
            records,
            dict(args.interest),
            sender=args.her,
            months=[args.month],
        )
        with open(os.path.join(analysis_dir, f"interest-{args.month}.json"), "w", encoding="utf-8") as fh:
            json.dump(series, fh, indent=2)
        statuses["interest"] = "written"

    pmap = personality_map(
        client, records, month=args.month, sender=args.her, consent_active=consent
    )
    statuses["personality_map"] = pmap["status"]
    if pmap["status"] == "written":
        path = os.path.join(analysis_dir, f"personality-{args.month}.md")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(
                f"# Personality map (hypotheses): {args.month}\n\n"
                f"Lines used: {pmap['lines']}. Confidence: {pmap['confidence']}.\n\n{pmap['text']}\n"
            )

    for name, status in statuses.items():
        print(f"{name}: {status}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
