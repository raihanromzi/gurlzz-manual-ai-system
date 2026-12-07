"""Chat-model client for the persona jobs (Task 16, 18, 15 part 2, F-82).

The model is 9router on this Mac (decision 9): `http://127.0.0.1:20128/v1`, OpenAI-compatible.
Standard library only. The API key is read from the native stack's env file and is never printed,
logged or put in an error message. Only localhost base URLs are accepted.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from urllib.parse import urlparse

LOCAL_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
DEFAULT_BASE = "http://127.0.0.1:20128/v1"
DEFAULT_MODEL = "Production Key/deepseek-v4-flash"
MAX_TOKENS = 800
KEY_NAME = "NINEROUTER_API_KEY"


class RouterError(RuntimeError):
    """A model call failed. The message holds a status or an error type, never the key or text."""


def load_key(env_file: str) -> str:
    with open(env_file, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line.startswith("export "):
                line = line[len("export "):].lstrip()
            if line.startswith(f"{KEY_NAME}="):
                value = line.split("=", 1)[1].strip().strip('"').strip("'")
                if value:
                    return value
    raise RouterError(f"{KEY_NAME} not found in the env file")


class NineRouterClient:
    def __init__(
        self,
        api_key: str,
        base_url: str = DEFAULT_BASE,
        model: str = DEFAULT_MODEL,
        timeout: float = 120.0,
    ) -> None:
        if urlparse(base_url).hostname not in LOCAL_HOSTS:
            raise RouterError("base_url must be a localhost address")
        if not api_key:
            raise RouterError("missing API key")
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout = timeout

    def complete(self, system: str, user: str) -> str:
        body = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                "temperature": 0.2,
                "max_tokens": MAX_TOKENS,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            self.base_url + "/chat/completions",
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read())
        except urllib.error.HTTPError as exc:
            raise RouterError(f"HTTP {exc.code}") from None
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise RouterError(type(exc).__name__) from None
        except ValueError:
            raise RouterError("response was not JSON") from None
        try:
            return data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            raise RouterError("unexpected response shape") from None
