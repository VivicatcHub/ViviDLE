"""--web: the review in the browser instead of the terminal.

A small local server (127.0.0.1 only) shows each section of the review as a page: old and new
values side by side, images as pictures, one Oui / Non / Plus tard choice per change. Answers go
back to the same review as the terminal's (refusals remembered, files written, `npm test` run).
"""
import json
import os
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "webreview.html")


class _Tee:
    """Writes to the real stream and keeps the last lines for the page."""

    def __init__(self, stream, ui):
        self.stream, self.ui, self.buf = stream, ui, ""

    def write(self, s):
        self.stream.write(s)
        self.buf += s
        *lines, self.buf = self.buf.replace("\r", "\n").split("\n")
        for line in lines:
            if line.strip():
                self.ui.add_log(line)
        return len(s)

    def flush(self):
        self.stream.flush()

    def isatty(self):
        return False

    def __getattr__(self, name):
        return getattr(self.stream, name)


class WebUI:
    def __init__(self, title, port=8765):
        self.title = title
        self.lock = threading.Lock()
        self.state = {"status": "loading", "title": title, "seq": 0, "section": None, "log": [], "result": None}
        self.answered = threading.Event()
        self.answers = None
        self.final_seen = threading.Event()
        ui = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _send(self, code, body, kind):
                data = body.encode("utf-8")
                self.send_response(code)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                if self.path in ("/", "/index.html"):
                    with open(PAGE, encoding="utf-8") as f:
                        self._send(200, f.read(), "text/html; charset=utf-8")
                elif self.path.startswith("/state"):
                    with ui.lock:
                        body = json.dumps(ui.state, ensure_ascii=False)
                        if ui.state["status"] == "done":
                            ui.final_seen.set()
                    self._send(200, body, "application/json")
                else:
                    self._send(404, "not found", "text/plain")

            def do_POST(self):
                if self.path != "/answer":
                    return self._send(404, "not found", "text/plain")
                length = int(self.headers.get("Content-Length") or 0)
                try:
                    data = json.loads(self.rfile.read(length) or b"{}")
                except json.JSONDecodeError:
                    return self._send(400, "bad json", "text/plain")
                with ui.lock:
                    if ui.state["status"] != "section" or data.get("seq") != ui.state["seq"]:
                        return self._send(409, "stale", "text/plain")
                    ui.answers = data
                    ui.state["status"] = "loading"
                    ui.state["section"] = None
                ui.answered.set()
                self._send(200, "{}", "application/json")

        for p in (port, 0):
            try:
                self.server = ThreadingHTTPServer(("127.0.0.1", p), Handler)
                break
            except OSError:
                continue
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/"

    def start(self):
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        sys.stdout = _Tee(sys.stdout, self)
        sys.stderr = _Tee(sys.stderr, self)
        print(f"Revue dans le navigateur : {self.url}", file=sys.stderr)
        try:
            webbrowser.open(self.url)
        except Exception:
            pass

    def add_log(self, line):
        with self.lock:
            log = self.state["log"]
            log.append(line)
            del log[:-60]

    def ask(self, section):
        """Show a section and wait for the answers: ({change id: "o"|"n"|"p"}, stop?)."""
        with self.lock:
            self.state["seq"] += 1
            self.state["status"] = "section"
            self.state["section"] = {**section, "seq": self.state["seq"]}
            self.answered.clear()
        print(f"  … en attente des réponses dans le navigateur ({self.url})", file=sys.stderr)
        self.answered.wait()
        data = self.answers or {}
        return data.get("answers") or {}, bool(data.get("stop"))

    def finish(self, result):
        with self.lock:
            self.state["status"] = "done"
            self.state["result"] = result
        # Let the page fetch the result before the program (and the server) ends.
        self.final_seen.wait(timeout=120)
        time.sleep(1.5)
