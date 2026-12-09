"""Smoke test for a built engine: starts it, checks it answers over stdio, then closes it.

Usage: python smoke_test.py path/to/cbx-engine[.exe]
Doesn't need the model weights; it only checks that the frozen engine starts and responds.
"""

import json
import subprocess
import sys
import tempfile
import threading
import time


def main() -> None:
    exe = sys.argv[1]
    data = tempfile.mkdtemp(prefix="cbx-smoke-")
    proc = subprocess.Popen(
        [exe, "worker", "--data-dir", data, "--preload", "none"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, encoding="utf-8", bufsize=1,
    )
    lines: list[dict] = []
    junk: list[str] = []

    def read() -> None:
        for line in proc.stdout:
            try:
                lines.append(json.loads(line))
            except json.JSONDecodeError:
                junk.append(line.rstrip())

    threading.Thread(target=read, daemon=True).start()

    def wait_for(pred, what: str, timeout: float = 180) -> dict:
        end = time.time() + timeout
        while time.time() < end:
            for m in lines:
                if pred(m):
                    return m
            if proc.poll() is not None:
                break
            time.sleep(0.2)
        print(proc.stderr.read()[-4000:], file=sys.stderr)
        sys.exit(f"FAIL: no {what}")

    ready = wait_for(lambda m: m.get("event") == "ready", "ready event")
    print("ready:", ready["data"]["device"], len(ready["data"]["tags"]), "tags")
    for rid, method in ((1, "status"), (2, "models.list"), (3, "voices.list"), (4, "no.such.method")):
        proc.stdin.write(json.dumps({"id": rid, "method": method, "params": {}}) + "\n")
        proc.stdin.flush()
    for rid in (1, 2, 3):
        reply = wait_for(lambda m, r=rid: m.get("id") == r, f"reply {rid}")
        if "error" in reply:
            sys.exit(f"FAIL: {reply}")
    if "error" not in wait_for(lambda m: m.get("id") == 4, "reply 4"):
        sys.exit("FAIL: unknown method did not return an error")
    if junk:
        sys.exit(f"FAIL: non-protocol output on stdout: {junk[:3]}")
    proc.stdin.close()
    proc.wait(timeout=30)
    print("engine smoke test passed")


if __name__ == "__main__":
    main()
