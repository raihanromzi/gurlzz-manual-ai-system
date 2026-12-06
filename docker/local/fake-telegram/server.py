"""Fake Telegram Bot API for local tests. Stdlib only. Not a Telegram server.

Serves the Bot API paths Hermes calls (/bot<token>/<method>). A test driver uses
/_test/inject to queue an incoming update and /_test/sent to read what the bot sent.
Every Bot API call is appended to /logs/telegram.jsonl (method, chat id, text length).
Message text is logged only as a length, not as content.
"""

import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

TOKEN = os.environ.get("FAKE_TELEGRAM_TOKEN", "")
LOG = os.environ.get("FAKE_TELEGRAM_LOG", "/logs/telegram.jsonl")
BOT = {"id": 900000001, "is_bot": True, "first_name": "Hermes Test", "username": "hermes_test_bot"}

lock = threading.Lock()
pending_updates: list = []
sent_messages: list = []
# Seeded from the clock so ids keep rising across restarts; the client keeps its offset.
next_update_id = int(time.time())
next_message_id = int(time.time())


def log(entry):
    entry["ts"] = time.time()
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


class Handler(BaseHTTPRequestHandler):
    def _json(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_params(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(length) if length else b""
        if self.headers.get("Content-Type", "").startswith("application/json") and raw:
            return json.loads(raw)
        if raw:
            from urllib.parse import parse_qs
            return {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        from urllib.parse import parse_qs
        return {k: v[0] for k, v in parse_qs(urlsplit(self.path).query).items()}

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/health":
            return self._json(200, {"status": "ok"})
        if path == "/_test/sent":
            with lock:
                return self._json(200, {"sent": list(sent_messages)})
        self._handle_method(path, self._read_params())

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == "/_test/inject":
            length = int(self.headers.get("Content-Length", "0") or 0)
            return self._inject(json.loads(self.rfile.read(length) or b"{}"))
        self._handle_method(path, self._read_params())

    def _inject(self, p):
        global next_update_id, next_message_id
        with lock:
            update = {
                "update_id": next_update_id,
                "message": {
                    "message_id": next_message_id,
                    "from": {"id": p["from_id"], "is_bot": False, "first_name": "Test"},
                    "chat": {"id": p["chat_id"], "type": "private", "first_name": "Test"},
                    "date": int(time.time()),
                    "text": p["text"],
                },
            }
            next_update_id += 1
            next_message_id += 1
            pending_updates.append(update)
        log({"event": "inject", "from_id": p["from_id"], "chat_id": p["chat_id"], "text_len": len(p["text"])})
        self._json(200, {"ok": True, "update_id": update["update_id"]})

    def _handle_method(self, path, params):
        global next_message_id
        parts = path.strip("/").split("/", 1)
        if len(parts) != 2 or not parts[0].startswith("bot"):
            return self._json(404, {"ok": False, "error_code": 404, "description": "Not Found"})
        token, method = parts[0][3:], parts[1]
        if TOKEN and token != TOKEN:
            log({"event": "bad_token", "method": method})
            return self._json(401, {"ok": False, "error_code": 401, "description": "Unauthorized"})
        if method != "getUpdates":  # polls are too frequent to log
            log({"event": "call", "method": method})

        if method == "getMe":
            return self._json(200, {"ok": True, "result": BOT})
        if method == "getUpdates":
            # Telegram semantics: an update stays queued until the client asks for offset > its id.
            offset = int(params.get("offset", 0) or 0)
            timeout = min(float(params.get("timeout", 0) or 0), 5.0)
            deadline = time.time() + timeout
            while True:
                with lock:
                    pending_updates[:] = [u for u in pending_updates if u["update_id"] >= offset]
                    updates = list(pending_updates)
                if updates or time.time() >= deadline:
                    break
                time.sleep(0.2)
            if updates:
                log({"event": "deliver", "update_ids": [u["update_id"] for u in updates]})
            return self._json(200, {"ok": True, "result": updates})
        if method == "sendMessage":
            text = str(params.get("text", ""))
            with lock:
                message = {"message_id": next_message_id, "chat": {"id": int(params.get("chat_id", 0)), "type": "private", "first_name": "Test"},
                           "date": int(time.time()), "text": text, "from": BOT}
                next_message_id += 1
                sent_messages.append({"chat_id": int(params.get("chat_id", 0)), "text": text})
            log({"event": "sendMessage", "chat_id": params.get("chat_id"), "text_len": len(text)})
            return self._json(200, {"ok": True, "result": message})
        if method == "getWebhookInfo":
            return self._json(200, {"ok": True, "result": {"url": "", "pending_update_count": len(pending_updates)}})
        return self._json(200, {"ok": True, "result": True})

    def log_message(self, fmt, *args):
        return


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8081), Handler).serve_forever()
