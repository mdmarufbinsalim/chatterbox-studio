"""Engine process for the desktop app. Started by Electron as `cbx worker --data-dir DIR`.

Protocol: newline-delimited JSON over stdin/stdout. No network, no ports.

  app -> engine   {"id": 7, "method": "voices.list", "params": {}}
  engine -> app   {"id": 7, "result": [...]}           or  {"id": 7, "error": "message"}
  engine -> app   {"event": "job", "data": {...}}      (pushed, no id)

Events: "ready", "status", "job", "download", "log".
Everything the ML libraries print is redirected to stderr, so stdout carries only protocol lines.

Files under the data directory:
  voices/<id>.wav + <id>.json      reference clips the user added
  history/<id>.wav + <id>.json     generated audio
"""

from __future__ import annotations

import json
import os
import queue
import sys
import threading
import time
import traceback
import uuid
from pathlib import Path

from . import core
from .core import TAG_RE, TURBO_TAGS, Engine, GenParams, log

MAX_TEXT_CHARS = 20_000
MODEL_BYTES = {"turbo": 2_987_680_596, "standard": 3_191_966_992}
MODEL_REPOS = {"turbo": "ResembleAI/chatterbox-turbo", "standard": "ResembleAI/chatterbox"}
MODEL_FILES = {"turbo": core.TURBO_FILES, "standard": core.STANDARD_FILES}


class RpcError(Exception):
    """An error whose message is safe and useful to show in the app."""


def _now() -> float:
    return round(time.time(), 3)


def _safe_id(value) -> str:
    if not isinstance(value, str) or not value or not all(c.isalnum() or c in "-_" for c in value):
        raise RpcError("invalid id")
    return value


def _num(params: dict, key: str, default: float, lo: float, hi: float) -> float:
    try:
        value = float(params.get(key, default))
    except (TypeError, ValueError):
        raise RpcError(f"{key} must be a number")
    if not lo <= value <= hi:
        raise RpcError(f"{key} must be between {lo} and {hi}")
    return value


# ---------------------------------------------------------------- output channel


class Channel:
    """Writes protocol lines to the real stdout; everything else printed goes to stderr."""

    def __init__(self):
        self._out = os.fdopen(os.dup(sys.stdout.fileno()), "w", encoding="utf-8", buffering=1)
        os.dup2(sys.stderr.fileno(), sys.stdout.fileno())   # stray prints from libraries -> stderr
        sys.stdout = sys.stderr
        self._lock = threading.Lock()

    def send(self, obj: dict) -> None:
        line = json.dumps(obj, separators=(",", ":"))
        with self._lock:
            self._out.write(line + "\n")
            self._out.flush()

    def event(self, name: str, data) -> None:
        self.send({"event": name, "data": data})


# ---------------------------------------------------------------- storage


class Store:
    """JSON-sidecar file store for voices and history items."""

    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)

    def wav(self, item_id: str) -> Path:
        return self.root / f"{_safe_id(item_id)}.wav"

    def _meta(self, item_id: str) -> Path:
        return self.root / f"{_safe_id(item_id)}.json"

    def get(self, item_id: str) -> dict | None:
        p = self._meta(item_id)
        return json.loads(p.read_text()) if p.exists() else None

    def put(self, meta: dict) -> dict:
        tmp = self._meta(meta["id"]).with_suffix(".json.tmp")
        tmp.write_text(json.dumps(meta, indent=2))
        tmp.replace(self._meta(meta["id"]))
        return meta

    def list(self) -> list[dict]:
        items = []
        for p in self.root.glob("*.json"):
            try:
                items.append(json.loads(p.read_text()))
            except (OSError, json.JSONDecodeError):
                continue
        return sorted(items, key=lambda m: m.get("created", 0), reverse=True)

    def delete(self, item_id: str) -> None:
        found = False
        for p in (self.wav(item_id), self._meta(item_id)):
            if p.exists():
                p.unlink()
                found = True
        if not found:
            raise RpcError("not found")


DEFAULT_VOICE_ID = "builtin-ryan"


class BuiltinVoices:
    """Read-only voices shipped with the app: <dir>/manifest.json plus <id>.wav for each entry."""

    PREFIX = "builtin-"

    def __init__(self, root: Path | None):
        self.root = root
        self.items: dict[str, dict] = {}
        if not root:
            return
        try:
            entries = json.loads((root / "manifest.json").read_text())
        except (OSError, json.JSONDecodeError) as e:
            log(f"built-in voices not loaded from {root}: {e}")
            return
        for entry in entries:
            vid = entry.get("id", "")
            if vid.startswith(self.PREFIX) and (root / f"{_safe_id(vid)}.wav").is_file():
                self.items[vid] = {**entry, "builtin": True, "created": 0, "path": str(root / f"{vid}.wav")}

    def get(self, vid: str) -> dict | None:
        return self.items.get(vid)

    def list(self) -> list[dict]:
        return list(self.items.values())


# ---------------------------------------------------------------- model downloads


class Downloader:
    def __init__(self, channel: Channel):
        self.channel = channel
        self.state: dict[str, dict] = {}
        self._lock = threading.Lock()

    @staticmethod
    def _repo_dir(kind: str) -> Path:
        from huggingface_hub.constants import HF_HUB_CACHE
        return Path(HF_HUB_CACHE) / ("models--" + MODEL_REPOS[kind].replace("/", "--"))

    def installed(self, kind: str) -> bool:
        from huggingface_hub import try_to_load_from_cache
        for f in MODEL_FILES[kind]:
            hit = try_to_load_from_cache(MODEL_REPOS[kind], f)
            if not isinstance(hit, str) or not Path(hit).exists():
                return False
        return True

    def _bytes_on_disk(self, kind: str) -> int:
        repo = self._repo_dir(kind)
        total = 0
        for snap in repo.glob("snapshots/*"):
            for f in snap.iterdir():
                if f.name in MODEL_FILES[kind] and f.exists():
                    total += f.stat().st_size
        for part in repo.glob("blobs/*.incomplete"):
            try:
                total += part.stat().st_size
            except FileNotFoundError:
                pass
        return total

    def status(self, kind: str) -> dict:
        installed = self.installed(kind)
        st = self.state.get(kind, {})
        downloading = st.get("status") == "downloading"
        done = MODEL_BYTES[kind] if installed else (self._bytes_on_disk(kind) if downloading else 0)
        return {
            "id": kind,
            "installed": installed,
            "status": "installed" if installed else st.get("status", "missing"),
            "bytes_done": min(done, MODEL_BYTES[kind]),
            "bytes_total": MODEL_BYTES[kind],
            "error": st.get("error"),
        }

    def start(self, kind: str) -> dict:
        with self._lock:
            if self.state.get(kind, {}).get("status") != "downloading" and not self.installed(kind):
                self.state[kind] = {"status": "downloading", "error": None}
                threading.Thread(target=self._run, args=(kind,), name=f"download-{kind}", daemon=True).start()
                threading.Thread(target=self._report, args=(kind,), name=f"progress-{kind}", daemon=True).start()
        return self.status(kind)

    def _run(self, kind: str) -> None:
        try:
            core.download_models([kind])
            self.state[kind] = {"status": "installed", "error": None}
        except Exception as e:  # network errors, disk full, ...
            log(f"download of {kind} failed: {e}")
            self.state[kind] = {"status": "error", "error": str(e) or e.__class__.__name__}
        self.channel.event("download", self.status(kind))

    def _report(self, kind: str) -> None:
        while self.state.get(kind, {}).get("status") == "downloading":
            self.channel.event("download", self.status(kind))
            time.sleep(1)


# ---------------------------------------------------------------- the service


class Service:
    def __init__(self, data_dir: Path, channel: Channel, threads: int | None, builtin_voices: Path | None = None):
        self.channel = channel
        self.voices = Store(data_dir / "voices")
        self.builtins = BuiltinVoices(builtin_voices)
        self.history = Store(data_dir / "history")
        self.downloader = Downloader(channel)
        self.engine = Engine(threads=threads)
        self.data_dir = data_dir
        self.jobs: dict[str, dict] = {}
        self.order: list[str] = []
        self.q: queue.Queue[str] = queue.Queue()
        self.loading: str | None = None
        threading.Thread(target=self._loop, name="tts-worker", daemon=True).start()

    # --- status

    def status(self) -> dict:
        return {
            "device": core.device(),
            "loaded_model": self.engine.kind,
            "loading_model": self.loading,
            "data_dir": str(self.data_dir),
            "tags": TURBO_TAGS,
        }

    def _push_status(self) -> None:
        self.channel.event("status", self.status())

    def preload(self, kind: str) -> None:
        if kind not in core.MODELS or not self.downloader.installed(kind):
            return

        def run():
            self.loading = kind
            self._push_status()
            try:
                with self.engine._lock:
                    self.engine.ensure(kind)
            except Exception as e:
                log(f"preload failed: {e}")
            finally:
                self.loading = None
                self._push_status()

        threading.Thread(target=run, name="preload", daemon=True).start()

    # --- jobs

    def _public(self, job: dict) -> dict:
        ahead = 0
        if job["status"] == "queued":
            for jid in self.order:
                if jid == job["id"]:
                    break
                if self.jobs[jid]["status"] in ("queued", "running"):
                    ahead += 1
        req = job["request"]
        return {
            "id": job["id"], "status": job["status"], "created": job["created"],
            "done": job["done"], "total": job["total"], "error": job["error"],
            "history_id": job["history_id"], "ahead": ahead,
            "text": req["text"][:160], "model": req["model"], "voice_id": req["voice_id"],
        }

    def _emit_job(self, job: dict) -> None:
        self.channel.event("job", self._public(job))

    def _loop(self) -> None:
        while True:
            job = self.jobs.get(self.q.get())
            if not job or job["status"] == "cancelled":
                continue
            job["status"] = "running"
            self._emit_job(job)
            try:
                self._run(job)
                job["status"] = "done"
            except Exception as e:
                traceback.print_exc()
                job["status"] = "error"
                job["error"] = str(e) or e.__class__.__name__
            self._emit_job(job)
            for other in self.jobs.values():   # queue positions moved
                if other["status"] == "queued":
                    self._emit_job(other)

    def _run(self, job: dict) -> None:
        import soundfile as sf

        req = job["request"]
        kind = req["model"]
        if not self.downloader.installed(kind):
            raise RpcError(f"the {kind} model is not downloaded yet")
        voice = self._voice(req["voice_id"])
        if not voice:
            raise RpcError("that voice no longer exists")
        ref = voice["path"]

        def progress(done: int, total: int) -> None:
            job["done"], job["total"] = done, total
            self._emit_job(job)

        if self.engine.kind != kind:
            self.loading = kind
            self._push_status()
        params = GenParams(
            model=kind, temperature=req["temperature"], top_p=req["top_p"],
            exaggeration=req["exaggeration"], cfg=req["cfg"], seed=req["seed"],
        )
        try:
            result = self.engine.synthesize(req["text"], params, ref=ref, on_progress=progress, on_chunk_log=log)
        finally:
            if self.loading:
                self.loading = None
                self._push_status()

        hid = job["id"]
        sf.write(self.history.wav(hid), result.audio, result.sample_rate)
        self.history.put({
            "id": hid,
            "created": _now(),
            "text": req["text"],
            "voice_id": req["voice_id"],
            "voice_name": voice["name"],
            "model": kind,
            "settings": {k: req[k] for k in ("temperature", "top_p", "exaggeration", "cfg", "seed")},
            "audio_seconds": round(result.audio_seconds, 2),
            "generate_seconds": round(result.generate_seconds, 2),
            "path": str(self.history.wav(hid)),
        })
        job["history_id"] = hid

    # --- RPC methods (called from the app)

    def rpc_status(self, _p):
        return self.status()

    def rpc_models_list(self, _p):
        return [self.downloader.status(k) for k in core.MODELS]

    def rpc_models_download(self, p):
        kind = p.get("model")
        if kind not in core.MODELS:
            raise RpcError("unknown model")
        return self.downloader.start(kind)

    def rpc_models_preload(self, p):
        self.preload(p.get("model", "turbo"))
        return True

    def _voice(self, vid: str) -> dict | None:
        """A built-in or user voice, with its reference clip path."""
        builtin = self.builtins.get(vid)
        if builtin:
            return builtin
        meta = self.voices.get(_safe_id(vid))
        return {**meta, "path": str(self.voices.wav(vid))} if meta else None

    @staticmethod
    def _not_builtin(vid) -> str:
        if isinstance(vid, str) and vid.startswith(BuiltinVoices.PREFIX):
            raise RpcError("built-in voices can't be changed")
        return _safe_id(vid)

    def rpc_voices_list(self, _p):
        user = [{**v, "path": str(self.voices.wav(v["id"]))} for v in self.voices.list()]
        return user + self.builtins.list()

    def rpc_voices_add(self, p):
        """Add a voice from an audio file on disk (the app writes uploads/recordings to a temp wav)."""
        import librosa
        import soundfile as sf

        if p.get("consent") is not True:
            raise RpcError("confirm you have the right to use this voice")
        name = str(p.get("name", "")).strip()[:60]
        if not name:
            raise RpcError("give the voice a name")
        src = Path(str(p.get("path", "")))
        if not src.is_file():
            raise RpcError("audio file not found")
        try:
            wav, sr = librosa.load(str(src), sr=None, mono=True)
        except Exception:
            raise RpcError("could not read that audio file")
        if p.get("trim", True):
            wav, _ = librosa.effects.trim(wav, top_db=35)
        dur = len(wav) / sr
        if dur <= core.TURBO_MIN_REF_SECONDS:
            raise RpcError(f"clip is {dur:.1f}s after trimming silence; it must be longer than 5 seconds")
        wav = wav[: int(sr * 30)]   # the models only use the first ~15 s
        vid = uuid.uuid4().hex[:12]
        sf.write(self.voices.wav(vid), wav, sr)
        meta = self.voices.put({
            "id": vid, "name": name, "description": str(p.get("description", "")).strip()[:200],
            "created": _now(), "duration": round(min(dur, 30.0), 2),
        })
        return {**meta, "path": str(self.voices.wav(vid))}

    def rpc_voices_update(self, p):
        meta = self.voices.get(self._not_builtin(p.get("id")))
        if not meta:
            raise RpcError("voice not found")
        for key, limit in (("name", 60), ("description", 200)):
            if isinstance(p.get(key), str):
                value = p[key].strip()[:limit]
                if value or key == "description":
                    meta[key] = value
        self.voices.put(meta)
        return {**meta, "path": str(self.voices.wav(meta["id"]))}

    def rpc_voices_delete(self, p):
        self.voices.delete(self._not_builtin(p.get("id")))
        return True

    def rpc_generate(self, p):
        text = str(p.get("text", ""))
        if len(text) > MAX_TEXT_CHARS:
            raise RpcError(f"text is longer than {MAX_TEXT_CHARS} characters")
        if not core.split_text(text):
            raise RpcError("text is empty")
        kind = p.get("model", "turbo")
        if kind not in core.MODELS:
            raise RpcError("unknown model")
        # Always clone a reference voice: the model's own built-in voice is not offered.
        voice_id = p.get("voice_id") or DEFAULT_VOICE_ID
        if not self._voice(voice_id):
            raise RpcError("choose a voice first")
        try:
            seed = int(p.get("seed", 0))
        except (TypeError, ValueError):
            raise RpcError("seed must be a whole number")
        req = {
            "text": text, "voice_id": voice_id, "model": kind,
            "temperature": _num(p, "temperature", 0.8, 0.05, 5.0),
            "top_p": _num(p, "top_p", 0.95, 0.01, 1.0),
            "exaggeration": _num(p, "exaggeration", 0.5, 0.25, 2.0),
            "cfg": _num(p, "cfg", 0.5, 0.0, 1.0),
            "seed": max(seed, 0),
        }
        job_id = uuid.uuid4().hex[:12]
        job = {
            "id": job_id, "status": "queued", "created": _now(), "request": req,
            "done": 0, "total": len(core.split_text(text)), "error": None, "history_id": None,
        }
        self.jobs[job_id] = job
        self.order = (self.order + [job_id])[-200:]
        self.q.put(job_id)
        warning = None
        if kind == "standard" and TAG_RE.search(text):
            warning = "Tags like [laugh] only work with Turbo. The standard model reads them aloud."
        return {**self._public(job), "warning": warning}

    def rpc_jobs_list(self, _p):
        return [self._public(self.jobs[j]) for j in self.order if self.jobs[j]["status"] in ("queued", "running")]

    def rpc_jobs_cancel(self, p):
        job = self.jobs.get(p.get("id"))
        if not job:
            raise RpcError("job not found")
        if job["status"] == "queued":
            job["status"] = "cancelled"
            self._emit_job(job)
        return self._public(job)

    def rpc_history_list(self, _p):
        return self.history.list()

    def rpc_history_delete(self, p):
        self.history.delete(_safe_id(p.get("id")))
        return True


def run(
    data_dir: Path,
    threads: int | None = None,
    preload: str | None = "turbo",
    builtin_voices: Path | None = None,
) -> None:
    channel = Channel()
    data_dir.mkdir(parents=True, exist_ok=True)
    service = Service(data_dir, channel, threads, builtin_voices)
    channel.event("ready", service.status())
    if preload:
        service.preload(preload)

    # Each request runs on its own thread so slow calls (adding a voice) don't block the others.
    def handle(msg: dict) -> None:
        rid = msg.get("id")
        method = str(msg.get("method", ""))
        fn = getattr(service, "rpc_" + method.replace(".", "_"), None)
        try:
            if fn is None:
                raise RpcError(f"unknown method: {method}")
            channel.send({"id": rid, "result": fn(msg.get("params") or {})})
        except RpcError as e:
            channel.send({"id": rid, "error": str(e)})
        except Exception as e:
            traceback.print_exc()
            channel.send({"id": rid, "error": f"internal error: {e}"})

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            log(f"ignored bad message: {line[:80]}")
            continue
        threading.Thread(target=handle, args=(msg,), daemon=True).start()
    # stdin closed: the app quit. Exit now rather than waiting on library threads.
    os._exit(0)
