"""Synthetic tests for the 9router client against a local fake server. Run: python3 -m unittest -v"""

import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from router_client import KEY_NAME, NineRouterClient, RouterError, load_key

KEY = "SYNTHETIC-KEY-123"


class Handler(BaseHTTPRequestHandler):
    seen = {}

    def log_message(self, *args):  # keep test output quiet
        pass

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        Handler.seen = {
            "path": self.path,
            "auth": self.headers.get("Authorization"),
            "body": json.loads(self.rfile.read(length)),
        }
        if Handler.seen["body"].get("model") == "fail-401":
            self.send_response(401)
            self.end_headers()
            return
        reply = {"choices": [{"message": {"content": "SYNTHETIC-REPLY"}}]}
        if Handler.seen["body"].get("model") == "bad-shape":
            reply = {"nope": True}
        payload = json.dumps(reply).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


class RouterClient(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Handler)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}/v1"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def test_request_shape_and_reply(self):
        client = NineRouterClient(KEY, base_url=self.base, model="synthetic-model")
        out = client.complete("SYSTEM-TEXT", "USER-TEXT")
        self.assertEqual(out, "SYNTHETIC-REPLY")
        self.assertEqual(Handler.seen["path"], "/v1/chat/completions")
        self.assertEqual(Handler.seen["auth"], f"Bearer {KEY}")
        self.assertEqual(Handler.seen["body"]["model"], "synthetic-model")
        self.assertEqual(Handler.seen["body"]["messages"][0], {"role": "system", "content": "SYSTEM-TEXT"})
        self.assertEqual(Handler.seen["body"]["messages"][1], {"role": "user", "content": "USER-TEXT"})

    def test_http_error_names_status_not_key(self):
        client = NineRouterClient(KEY, base_url=self.base, model="fail-401")
        with self.assertRaises(RouterError) as ctx:
            client.complete("s", "u")
        self.assertEqual(str(ctx.exception), "HTTP 401")
        self.assertNotIn(KEY, str(ctx.exception))

    def test_unexpected_shape_is_an_error(self):
        client = NineRouterClient(KEY, base_url=self.base, model="bad-shape")
        with self.assertRaises(RouterError):
            client.complete("s", "u")

    def test_non_local_base_url_is_refused(self):
        with self.assertRaises(RouterError):
            NineRouterClient(KEY, base_url="https://api.example.com/v1")

    def test_missing_key_is_refused(self):
        with self.assertRaises(RouterError):
            NineRouterClient("")

    def test_load_key_reads_named_line_only(self):
        import os
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "synthetic.env")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(f"OTHER=1\nNINEROUTER_API_KEY='{KEY}'\n")
            self.assertEqual(load_key(path), KEY)
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(f"export {KEY_NAME}={KEY}\n")
            self.assertEqual(load_key(path), KEY)
            with open(path, "w", encoding="utf-8") as fh:
                fh.write("OTHER=1\n")
            with self.assertRaises(RouterError):
                load_key(path)


if __name__ == "__main__":
    unittest.main()
