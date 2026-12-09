"""cbx: the Chatterbox engine behind Chatterbox Studio, plus developer commands.

The desktop app runs `cbx worker` itself; users never need this command line.

Models:
  turbo     Chatterbox Turbo (350M). Supports paralinguistic tags like [laugh], [chuckle].
  standard  Original Chatterbox (500M). Supports --exaggeration and --cfg, no tags.

Examples:
  cbx say "Hi there [chuckle] that was fun." -o hi.wav
  cbx say "Hello." --ref voices/me.wav -o hello.wav
  cbx say --file chapter1.txt --ref voices/me.wav -o chapter1.wav
  cbx bench --ref voices/sample.flac
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
import time
from pathlib import Path

from . import core
from .core import TAG_RE, TURBO_TAGS, Engine, GenParams, log


def _fail(msg: str) -> None:
    sys.exit(f"error: {msg}")


def cmd_say(args) -> None:
    if args.file:
        text = sys.stdin.read() if args.file == "-" else Path(args.file).read_text(encoding="utf-8")
    elif args.text:
        text = " ".join(args.text)
    else:
        _fail("give text to speak, or --file PATH (use --file - for stdin)")
    if args.model == "standard" and TAG_RE.search(text):
        log("warning: [tags] only work with --model turbo; the standard model will read them literally")

    ref = args.ref
    try:
        if ref:
            dur = core.check_reference(ref, args.model)
            if dur < 10:
                log(f"note: reference is {dur:.1f}s; 10 to 20 seconds of clean speech clones best")
            if args.trim_ref:
                ref = core.trim_silence(ref)
                core.check_reference(ref, args.model)
    except ValueError as e:
        _fail(str(e))

    params = GenParams(
        model=args.model, temperature=args.temperature, top_p=args.top_p,
        exaggeration=args.exaggeration, cfg=args.cfg, seed=args.seed,
        max_chars=args.max_chars, gap=args.gap,
    )
    engine = Engine(threads=args.threads)
    try:
        result = engine.synthesize(text, params, ref=ref, on_chunk_log=lambda m: log("  " + m))
    except ValueError as e:
        _fail(str(e))

    import soundfile as sf
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(out, result.audio, result.sample_rate)
    log(
        f"saved {out}  |  {result.audio_seconds:.1f}s audio  |  load {result.load_seconds:.1f}s, "
        f"voice {result.voice_seconds:.1f}s, generate {result.generate_seconds:.1f}s "
        f"({result.generate_seconds / result.audio_seconds:.2f}x real time)"
    )


def cmd_tags(_args) -> None:
    print("Tags supported by --model turbo (put them inline in the text):")
    for tag in TURBO_TAGS:
        print(f"  {tag}")
    print('\nExample: cbx say "Oh no. [sigh] Not again. [chuckle] Fine." -o out.wav')


def cmd_download(args) -> None:
    core.download_models(args.models or list(core.MODELS))


BENCH_TEXTS = {
    "short": "Hello there! [chuckle] Thanks for stopping by today.",
    "medium": (
        "So I opened the box, and guess what was inside? [gasp] Absolutely nothing. "
        "Not a single thing. [sigh] Typical."
    ),
    "long": (
        "Welcome back to the show. Today we're talking about something a little unusual. "
        "[chuckle] I know, I know, I say that every week. But this time I mean it. "
        "We tested a dozen voice models on an ordinary office computer, and the results "
        "surprised everyone on the team, including me."
    ),
}


def cmd_bench(args) -> None:
    import numpy as np
    import soundfile as sf
    import torch

    engine = Engine(threads=args.threads)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    results = {
        "cpu": _cpu_name(), "threads": torch.get_num_threads(), "torch": torch.__version__,
        "reference": args.ref, "runs_per_text": args.runs, "models": {},
    }
    for kind in args.models:
        log(f"\n=== {kind} ===")
        load_s = engine.ensure(kind)
        try:
            voice_s = engine.use_voice(args.ref)
        except ValueError as e:
            _fail(str(e))
        if args.ref:
            log(f"voice prep (reference clip): {voice_s:.1f}s")
        core.set_seed(1234)
        params = GenParams(model=kind)
        texts = dict(BENCH_TEXTS)
        if kind == "standard":  # standard reads tags aloud, so strip them for a fair test
            texts = {k: re.sub(r"\s*\[[a-z ]+\]\s*", " ", v).strip() for k, v in texts.items()}
        log("warm-up…")
        engine._generate_chunk("Warm up.", params)

        per_text = {}
        for name, text in texts.items():
            gens, durs = [], []
            for run in range(args.runs):
                t0 = time.perf_counter()
                wav = engine._generate_chunk(text, params)
                gens.append(time.perf_counter() - t0)
                durs.append(len(wav) / engine.sample_rate)
                if run == 0:
                    sf.write(out_dir / f"{kind}_{name}.wav", wav.astype(np.float32), engine.sample_rate)
            gen, dur = statistics.median(gens), statistics.median(durs)
            per_text[name] = {
                "chars": len(text), "audio_s": round(dur, 2), "generate_s": round(gen, 2),
                "rtf": round(gen / dur, 2), "all_runs_s": [round(g, 2) for g in gens],
            }
            log(f"{name:>6} ({len(text):3d} chars): {dur:5.1f}s audio in {gen:5.1f}s  -> {gen / dur:.2f}x real time")
        results["models"][kind] = {"load_s": round(load_s, 1), "voice_prep_s": round(voice_s, 1), "texts": per_text}

    try:
        import resource  # Unix only
        results["peak_ram_gb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024 / 1024, 2)
    except ImportError:
        results["peak_ram_gb"] = None
    (out_dir / "results.json").write_text(json.dumps(results, indent=2))
    log(f"\npeak RAM: {results['peak_ram_gb']} GB")
    log(f"samples + results.json written to {out_dir}/")


def cmd_worker(args) -> None:
    from .worker import run

    run(
        data_dir=Path(args.data_dir).expanduser(),
        threads=args.threads,
        preload=None if args.preload == "none" else args.preload,
        builtin_voices=Path(args.builtin_voices).expanduser() if args.builtin_voices else None,
    )


def _cpu_name() -> str:
    try:
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return "unknown"


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="cbx",
        description="Local text-to-speech with Chatterbox (voice cloning + [laugh]/[chuckle] tags).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="Examples:" + __doc__.split("Examples:", 1)[1],
    )
    sub = parser.add_subparsers(dest="command", required=True)

    say = sub.add_parser("say", help="turn text into speech")
    say.add_argument("text", nargs="*", help="text to speak (or use --file)")
    say.add_argument("-f", "--file", help="read text from a file ('-' for stdin)")
    say.add_argument("-o", "--out", default="out.wav", help="output .wav path (default: out.wav)")
    say.add_argument("-r", "--ref", help="reference voice clip to clone (wav/flac/mp3; >5s for turbo)")
    say.add_argument("-m", "--model", choices=core.MODELS, default="turbo",
                     help="turbo: tags like [laugh]; standard: --exaggeration/--cfg (default: turbo)")
    say.add_argument("-t", "--temperature", type=float, default=0.8, help="randomness, 0.05 to 5 (default 0.8)")
    say.add_argument("--top-p", type=float, default=0.95, help="turbo sampling top-p (default 0.95)")
    say.add_argument("-e", "--exaggeration", type=float, default=0.5,
                     help="standard only: expressiveness 0.25 to 2 (default 0.5)")
    say.add_argument("-c", "--cfg", type=float, default=0.5, help="standard only: CFG/pace 0.2 to 1 (default 0.5)")
    say.add_argument("-s", "--seed", type=int, default=0, help="random seed, 0 = random (default 0)")
    say.add_argument("--trim-ref", action="store_true", help="trim silence from the reference clip first")
    say.add_argument("--max-chars", type=int, default=300, help="max characters per chunk (default 300)")
    say.add_argument("--gap", type=float, default=0.15, help="seconds of silence between chunks (default 0.15)")
    say.add_argument("--threads", type=int, help="CPU threads for PyTorch (default: PyTorch's choice)")
    say.set_defaults(func=cmd_say)

    worker = sub.add_parser("worker", help="engine process for the desktop app (JSON over stdin/stdout)")
    worker.add_argument("--data-dir", required=True, help="where voices and history are stored")
    worker.add_argument("--preload", choices=[*core.MODELS, "none"], default="turbo",
                        help="model to load at startup (default turbo)")
    worker.add_argument("--threads", type=int, help="CPU threads for PyTorch")
    worker.add_argument("--builtin-voices", help="folder with manifest.json and <id>.wav voices shipped with the app")
    worker.set_defaults(func=cmd_worker)

    dl = sub.add_parser("download", help="pre-download model weights (otherwise fetched on first use)")
    dl.add_argument("models", nargs="*", choices=core.MODELS)
    dl.set_defaults(func=cmd_download)

    tags = sub.add_parser("tags", help="list the [tags] turbo understands")
    tags.set_defaults(func=cmd_tags)

    bench = sub.add_parser("bench", help="measure generation speed on this machine")
    bench.add_argument("-r", "--ref", help="reference voice clip (recommended; tests cloning)")
    bench.add_argument("--models", nargs="+", choices=core.MODELS, default=list(core.MODELS))
    bench.add_argument("--runs", type=int, default=3, help="runs per text, median reported (default 3)")
    bench.add_argument("--threads", type=int, help="CPU threads for PyTorch")
    bench.add_argument("--out-dir", default="bench_out", help="where to write samples + results.json")
    bench.set_defaults(func=cmd_bench)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
