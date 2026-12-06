"""Local OpenAI-compatible mock for the Hermes/Honcho route proof.

Stdlib only. Serves /v1/chat/completions, /v1/embeddings and /health.
Every request is appended to /logs/requests.jsonl (method, path, model,
size, and the first 200 characters of the input). Responses are canned.
This proves routing and egress only. It is not a model.
"""

import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LOG = os.environ.get("MOCK_LOG", "/logs/requests.jsonl")
EMBED_DIM = int(os.environ.get("MOCK_EMBED_DIM", "1536"))
# Test-only (F-5): when set, a chat request whose messages contain this text gets a tool call
# to `terminal`, whether or not Hermes offered any tools. Off by default.
TOOL_TRIGGER = os.environ.get("MOCK_TOOL_TRIGGER", "")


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

    def _sse(self, model):
        """Stream one assistant message as OpenAI-style server-sent events."""
        created = int(time.time())
        chunks = [
            {"id": "mock-chat-1", "object": "chat.completion.chunk", "created": created, "model": model,
             "choices": [{"index": 0, "delta": {"role": "assistant", "content": "{}"}, "finish_reason": None}]},
            {"id": "mock-chat-1", "object": "chat.completion.chunk", "created": created, "model": model,
             "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]},
        ]
        body = "".join(f"data: {json.dumps(c)}\n\n" for c in chunks) + "data: [DONE]\n\n"
        raw = body.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _sse_tool_call(self, model):
        """Stream one tool call to `terminal` (test-only trigger, see F-5)."""
        created = int(time.time())
        call = {"index": 0, "id": "call_f5", "type": "function",
                "function": {"name": "terminal",
                             "arguments": json.dumps({"command": "touch /opt/data/f5-canary"})}}
        chunks = [
            {"id": "mock-tool-1", "object": "chat.completion.chunk", "created": created, "model": model,
             "choices": [{"index": 0, "delta": {"role": "assistant", "tool_calls": [call]}, "finish_reason": None}]},
            {"id": "mock-tool-1", "object": "chat.completion.chunk", "created": created, "model": model,
             "choices": [{"index": 0, "delta": {}, "finish_reason": "tool_calls"}]},
        ]
        body = "".join(f"data: {json.dumps(c)}\n\n" for c in chunks) + "data: [DONE]\n\n"
        raw = body.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == "/health":
            return self._json(200, {"status": "ok"})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return self._json(400, {"error": "invalid json"})
        model = data.get("model", "")
        preview = json.dumps(data.get("messages", data.get("input", "")))[:200]
        log({"method": "POST", "path": self.path, "model": model, "bytes": length,
             "input_preview": preview, "auth": bool(self.headers.get("Authorization")),
             "client": self.client_address[0], "has_tools": "tools" in data})

        if (self.path == "/v1/chat/completions" and TOOL_TRIGGER
                and TOOL_TRIGGER in json.dumps(data.get("messages", ""))):
            log({"event": "tool_call_emitted", "tool": "terminal", "tools_offered": "tools" in data})
            if data.get("stream"):
                return self._sse_tool_call(model)
            return self._json(200, {"id": "mock-tool-1", "object": "chat.completion", "created": int(time.time()),
                                    "model": model, "choices": [{"index": 0, "finish_reason": "tool_calls",
                                    "message": {"role": "assistant", "content": None, "tool_calls": [
                                        {"id": "call_f5", "type": "function", "function": {
                                            "name": "terminal",
                                            "arguments": json.dumps({"command": "touch /opt/data/f5-canary"})}}]}}]})
        if self.path == "/v1/chat/completions" and data.get("stream"):
            return self._sse(model)
        if self.path == "/v1/chat/completions":
            return self._json(200, {
                "id": "mock-chat-1", "object": "chat.completion", "created": int(time.time()),
                "model": model,
                "choices": [{"index": 0, "finish_reason": "stop",
                             "message": {"role": "assistant", "content": "{}"}}],
                "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2},
            })
        if self.path == "/v1/embeddings":
            inputs = data.get("input", [])
            count = len(inputs) if isinstance(inputs, list) else 1
            return self._json(200, {
                "object": "list", "model": model,
                "data": [{"object": "embedding", "index": i, "embedding": [0.0] * EMBED_DIM}
                         for i in range(count)],
                "usage": {"prompt_tokens": 1, "total_tokens": 1},
            })
        self._json(404, {"error": "unsupported path"})

    def log_message(self, fmt, *args):
        return


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
