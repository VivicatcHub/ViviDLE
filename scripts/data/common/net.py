"""One polite HTTP session for every source, with retries and an optional on-disk cache.

The sync scripts download everything again on each run, so two runs agree whenever the sources
agree. `--cache` keeps every answer in `scripts/data/.cache/` instead: handy while working on a
script, never needed to use one.
"""
import hashlib
import json
import os
import sys
import time

import requests

USER_AGENT = "Mozilla/5.0 (compatible; dle-data-sync/2.0)"


class Http:
    def __init__(self, cache_dir=None, delay=0.2):
        self.session = requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self.cache_dir = cache_dir
        self.delay = delay
        self.memo = {}
        self.requests = 0
        if cache_dir:
            os.makedirs(cache_dir, exist_ok=True)

    def _key(self, method, url, payload):
        return hashlib.sha1(f"{method} {url} {json.dumps(payload, sort_keys=True)}".encode()).hexdigest()

    def _cached(self, key):
        if key in self.memo:
            return self.memo[key]
        if self.cache_dir:
            path = os.path.join(self.cache_dir, key + ".json")
            if os.path.exists(path):
                with open(path, encoding="utf-8") as f:
                    data = json.load(f)
                self.memo[key] = data
                return data
        return None

    def _store(self, key, data):
        self.memo[key] = data
        if self.cache_dir:
            with open(os.path.join(self.cache_dir, key + ".json"), "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)

    def _send(self, method, url, payload, wait_header=None):
        for attempt in range(8):
            try:
                if method == "GET":
                    r = self.session.get(url, params=payload, timeout=90)
                else:
                    r = self.session.post(url, json=payload, timeout=90)
                self.requests += 1
                if r.status_code == 429 or r.status_code >= 500:
                    wait = int(r.headers.get("Retry-After", 0) or 0) or 5 * (attempt + 1)
                    print(f"\n  {url}: HTTP {r.status_code}, nouvel essai dans {wait} s", file=sys.stderr)
                    time.sleep(wait)
                    continue
                r.raise_for_status()
                time.sleep(self.delay)
                return r
            except (requests.ConnectionError, requests.Timeout) as e:
                if attempt == 7:
                    raise
                wait = 5 * (attempt + 1)
                print(f"\n  {url}: {type(e).__name__}, nouvel essai dans {wait} s", file=sys.stderr)
                time.sleep(wait)
        raise RuntimeError(f"{url}: no answer after 8 tries")

    def get_json(self, url, params):
        key = self._key("GET", url, params)
        hit = self._cached(key)
        if hit is not None:
            return hit
        data = self._send("GET", url, params).json()
        self._store(key, data)
        return data

    def post_json(self, url, payload, delay=None):
        key = self._key("POST", url, payload)
        hit = self._cached(key)
        if hit is not None:
            return hit
        r = self._send("POST", url, payload)
        if delay:
            time.sleep(delay)
        data = r.json()
        self._store(key, data)
        return data


class Progress:
    """One self-erasing status line on stderr (a plain line per step when stderr is not a terminal)."""

    def __init__(self, label, total):
        self.label, self.total, self.done = label, total, 0
        self.tty = sys.stderr.isatty()
        self.last = 0.0

    def step(self, what=""):
        self.done += 1
        now = time.monotonic()
        if self.tty and (now - self.last > 0.2 or self.done == self.total):
            self.last = now
            line = f"  {self.label} {self.done}/{self.total} {what}"[:110]
            print("\r" + line.ljust(110), end="", file=sys.stderr, flush=True)
        elif not self.tty and (self.done == self.total or self.done % 100 == 0):
            print(f"  {self.label} {self.done}/{self.total}", file=sys.stderr)

    def end(self):
        if self.tty:
            print("\r" + f"  {self.label} {self.total}/{self.total}".ljust(110), file=sys.stderr)
