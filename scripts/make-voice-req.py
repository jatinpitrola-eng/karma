#!/usr/bin/env python3
"""Build a /api/support/voice request from a WAV file."""
import base64
import json
import sys

src = sys.argv[1] if len(sys.argv) > 1 else "/tmp/test-q.wav"
out = sys.argv[2] if len(sys.argv) > 2 else "/tmp/voice-req.json"
lang = sys.argv[3] if len(sys.argv) > 3 else "en"

with open(src, "rb") as f:
    b64 = base64.b64encode(f.read()).decode("ascii")

with open(out, "w") as f:
    json.dump({"audio": b64, "lang": lang, "history": []}, f)

print(f"OK request written ({len(b64)} b64 chars) → {out}")
