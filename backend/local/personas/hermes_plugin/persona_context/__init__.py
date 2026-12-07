"""Persona selected-line context (Task 13, F-70).

Hermes calls `pre_llm_call` before each model request. For the two persona profiles only, this
plugin finds the vault chat lines that match the words of the user's message and returns them as an
escaped, untrusted data block. Hermes adds that block to the turn at API time; it is not saved to
history. Any other profile gets nothing. The selection and escaping are in
`backend/local/personas/context.py` (the single source of the rules); this file only wires it in.

Fails closed: any error returns no context, and the log records the error type and count only,
never chat text.
"""

from __future__ import annotations

import importlib.util
import json
import logging
import os
import re
from pathlib import Path

logger = logging.getLogger("persona_context")

REPO = Path(os.environ.get(
    "HERMES_PERSONA_REPO",
    Path.home() / "Documents/Development/gurlzz-manual-ai-system",
))
CONTEXT_PY = REPO / "backend/local/personas/context.py"
VAULT = Path(os.environ.get("HERMES_VAULT_DIR", Path.home() / "Documents/Hermes/hermes-vault"))
PROFILE_PERSONA = {"dr-love": "dr_love", "mr-analytics": "mr_analytics"}
STOP_WORDS = frozenset({
    "about", "that", "this", "with", "what", "when", "where", "which", "would", "should",
    "could", "have", "from", "they", "them", "your", "there", "their", "just", "like",
    "does", "know", "tell", "think", "make", "help", "please",
})
MAX_TERMS = 8


def _load_context_module():
    spec = importlib.util.spec_from_file_location("persona_context_rules", CONTEXT_PY)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def _persona() -> str | None:
    home = os.environ.get("HERMES_HOME", "")
    return PROFILE_PERSONA.get(Path(home).name)


def _terms(message: str) -> list[str]:
    words = re.findall(r"[A-Za-z][A-Za-z']{3,}", message.lower())
    out: list[str] = []
    for w in words:
        if w in STOP_WORDS or w in out:
            continue
        out.append(w)
        if len(out) == MAX_TERMS:
            break
    return out


def _records() -> list[dict]:
    records: list[dict] = []
    for path in sorted((VAULT / "chats" / "normalized").glob("*.jsonl")):
        with path.open(encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line:
                    records.append(json.loads(line))
    return records


def _pre_llm_call(user_message: str = "", **_kwargs):
    persona = _persona()
    if persona is None or not user_message:
        return None
    try:
        rules = _load_context_module()
        terms = _terms(user_message)
        if not terms:
            return None
        built = rules.build_context(persona, terms, _records())
        if built["selected"] == 0:
            return None
        logger.info("persona_context: %s selected %d line(s)", persona, built["selected"])
        return {"context": built["text"]}
    except Exception as exc:  # fail closed: no chat text reaches the model
        logger.warning("persona_context: no context added (%s)", type(exc).__name__)
        return None


def register(ctx) -> None:
    ctx.register_hook("pre_llm_call", _pre_llm_call)
