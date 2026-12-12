import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")
KEY = os.environ["GEMINI_API_KEY"]
BASE = "https://generativelanguage.googleapis.com/v1beta"
CANDIDATES = [
    "gemini-2.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-lite-latest",
]


def call(url, body):
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": KEY},
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")
    except Exception as e:
        return 0, {"error": {"message": f"{type(e).__name__}: {e}"}}


for name in CANDIDATES:
    start = time.time()
    status, out = call(
        f"{BASE}/models/{name}:generateContent",
        {"contents": [{"parts": [{"text": "Réponds seulement par : ok"}]}]},
    )
    secs = time.time() - start
    if status == 200:
        text = out["candidates"][0]["content"]["parts"][0]["text"].strip()[:30]
        print(f"{name:28s} {status} | {secs:5.1f} s | {text}")
    else:
        msg = out.get("error", {}).get("message", "")[:110]
        print(f"{name:28s} {status} | {secs:5.1f} s | {msg}")