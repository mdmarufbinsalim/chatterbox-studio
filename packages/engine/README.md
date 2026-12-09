# engine (cbx)

The Python side of Chatterbox Studio. The desktop app runs `cbx worker` itself; users never use this
command line.

## Modules

| File | What it does |
|---|---|
| `src/cbx/core.py` | Loads a Chatterbox model, caches voice conditioning, splits long text and generates audio |
| `src/cbx/worker.py` | The engine process for the app: newline-delimited JSON over stdin/stdout, a job queue, voice and history storage, model downloads |
| `src/cbx/cli.py` | Command entry point: `worker` for the app, plus developer commands |

## Developer commands

```bash
uv sync                                   # Python 3.12 + CPU-only PyTorch
uv run cbx say "Hi [laugh] there." -o out.wav [--ref voice.wav] [--model standard]
uv run cbx tags                           # list Turbo's expression tags
uv run cbx download [turbo] [standard]    # fetch model weights
uv run cbx bench --ref voice.wav          # speed benchmark (see BENCHMARK.md)
```

## Bundling

`build_engine.py` freezes the engine with PyInstaller into `dist/cbx-engine/` (about 1.7 GB on disk and
0.5 GB compressed, mostly PyTorch). electron-builder copies that folder into the app's resources.
`smoke_test.py` checks that a built engine starts and answers over stdio, without needing model weights.

## Worker protocol

```
app -> engine   {"id": 7, "method": "voices.list", "params": {}}
engine -> app   {"id": 7, "result": [...]}        or  {"id": 7, "error": "message"}
engine -> app   {"event": "job", "data": {...}}   (pushed: ready, status, job, download)
```

Methods: `status`, `models.list`, `models.download`, `models.preload`, `voices.list`, `voices.add`,
`voices.update`, `voices.delete`, `generate`, `jobs.list`, `jobs.cancel`, `history.list`, `history.delete`.

Everything the ML libraries print is redirected to stderr, so stdout carries only protocol lines.

## Notes

- Downloads use plain HTTP (`HF_HUB_DISABLE_XET=1`) because Hugging Face's Xet downloader stalled during
  testing. Interrupted downloads resume.
- `setuptools<81` is pinned because the watermark library still imports `pkg_resources`.
- Turbo needs a reference clip longer than 5 seconds. The models use only about the first 15 seconds.
