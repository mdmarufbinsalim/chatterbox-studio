"""Model engine shared by the CLI and the HTTP server.

Loads one Chatterbox model at a time, caches each voice's conditioning so a voice is
prepared only once per model, and turns long text into one waveform chunk by chunk.
"""

from __future__ import annotations

import os

# Hugging Face's default "Xet" downloader stalled repeatedly on these files;
# plain HTTP is reliable and resumes interrupted downloads. Override by setting it to 0.
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("TQDM_DISABLE", "1")  # the model's per-token progress bars flood the terminal
os.environ.setdefault("TRANSFORMERS_VERBOSITY", "error")

import random
import re
import sys
import tempfile
import threading
import time
import warnings
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

MODELS = ("turbo", "standard")

TURBO_TAGS = [
    "[laugh]", "[chuckle]", "[sigh]", "[gasp]", "[cough]", "[clear throat]",
    "[sniff]", "[groan]", "[shush]", "[whispering]", "[angry]", "[happy]",
    "[sarcastic]", "[surprised]", "[fear]", "[crying]", "[dramatic]",
    "[narration]", "[advertisement]",
]

TURBO_FILES = [
    "t3_turbo_v1.safetensors", "s3gen_meanflow.safetensors", "ve.safetensors", "conds.pt",
    "added_tokens.json", "merges.txt", "special_tokens_map.json", "tokenizer_config.json", "vocab.json",
]
STANDARD_FILES = ["ve.safetensors", "tokenizer.json", "conds.pt", "s3gen.safetensors", "t3_cfg.safetensors"]

TAG_RE = re.compile(r"\[[a-z ]+\]")
TURBO_MIN_REF_SECONDS = 5.0


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def quiet_libraries() -> None:
    warnings.filterwarnings("ignore")
    import logging
    for name in ("transformers", "diffusers", "chatterbox", "huggingface_hub"):
        logging.getLogger(name).setLevel(logging.ERROR)


def set_seed(seed: int) -> None:
    if not seed:
        return
    import numpy as np
    import torch
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def device() -> str:
    import torch
    return "cuda" if torch.cuda.is_available() else "cpu"


def download_models(kinds: list[str]) -> None:
    """Fetch only the weight files each model needs into the Hugging Face cache."""
    from huggingface_hub import hf_hub_download, snapshot_download
    token = os.getenv("HF_TOKEN") or None
    if "turbo" in kinds:
        log("turbo: downloading ~3.0 GB…")
        log("  -> " + snapshot_download(repo_id="ResembleAI/chatterbox-turbo", allow_patterns=TURBO_FILES, token=token))
    if "standard" in kinds:
        log("standard: downloading ~3.2 GB…")
        path = ""
        for f in STANDARD_FILES:
            path = hf_hub_download(repo_id="ResembleAI/chatterbox", filename=f, token=token)
        log("  -> " + str(Path(path).parent))


def load_model(kind: str):
    """Load a model on CPU (or CUDA if present). Returns (model, seconds)."""
    t0 = time.perf_counter()
    if kind == "turbo":
        from chatterbox.tts_turbo import ChatterboxTurboTTS
        from huggingface_hub import snapshot_download
        # Only the files Turbo loads (skips the unused 1 GB s3gen.safetensors).
        ckpt = snapshot_download(
            repo_id="ResembleAI/chatterbox-turbo",
            token=os.getenv("HF_TOKEN") or None,
            allow_patterns=TURBO_FILES,
        )
        model = ChatterboxTurboTTS.from_local(ckpt, device())
    elif kind == "standard":
        from chatterbox.tts import ChatterboxTTS
        model = ChatterboxTTS.from_pretrained(device=device())
    else:
        raise ValueError(f"unknown model: {kind}")
    return model, time.perf_counter() - t0


def audio_duration(path: str | Path) -> float:
    import librosa
    return float(librosa.get_duration(path=str(path)))


def check_reference(path: str | Path, kind: str) -> float:
    """Validate a reference clip for a model. Returns its duration; raises ValueError if unusable."""
    if not Path(path).exists():
        raise ValueError(f"reference file not found: {path}")
    dur = audio_duration(path)
    if kind == "turbo" and dur <= TURBO_MIN_REF_SECONDS:
        raise ValueError(f"Turbo needs a reference clip longer than 5 seconds (this one is {dur:.1f}s)")
    return dur


def trim_silence(path: str | Path, out: str | Path | None = None) -> str:
    """Strip leading/trailing silence from a clip. Writes a wav (temp file unless out is given)."""
    import librosa
    import soundfile as sf
    wav, sr = librosa.load(str(path), sr=None)
    trimmed, _ = librosa.effects.trim(wav, top_db=35)
    out = out or tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
    sf.write(str(out), trimmed, sr)
    return str(out)


def split_text(text: str, max_chars: int = 300) -> list[str]:
    """Split text into chunks of at most max_chars, on sentence boundaries where possible."""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= max_chars:
        return [text] if text else []
    sentences = re.split(r"(?<=[.!?…])\s+", text)
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        while len(sentence) > max_chars:  # one very long sentence: break at commas, then spaces
            cut = sentence.rfind(", ", 0, max_chars)
            if cut < max_chars // 3:
                cut = sentence.rfind(" ", 0, max_chars)
            if cut <= 0:
                cut = max_chars
            head, sentence = sentence[: cut + 1].strip(), sentence[cut + 1 :].strip()
            if current:
                chunks.append(current)
                current = ""
            chunks.append(head)
        if current and len(current) + 1 + len(sentence) > max_chars:
            chunks.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}".strip()
    if current:
        chunks.append(current)
    return chunks


@dataclass
class GenParams:
    model: str = "turbo"
    temperature: float = 0.8
    top_p: float = 0.95         # turbo only
    exaggeration: float = 0.5   # standard only
    cfg: float = 0.5            # standard only
    seed: int = 0
    max_chars: int = 300
    gap: float = 0.15           # seconds of silence between chunks


@dataclass
class GenResult:
    sample_rate: int
    audio: "object"             # float32 numpy array, mono
    chunks: int
    audio_seconds: float
    generate_seconds: float
    load_seconds: float
    voice_seconds: float


ProgressFn = Callable[[int, int], None]  # (chunks_done, chunks_total)


class Engine:
    """Keeps one model in memory and caches voice conditioning. Thread-safe (one call at a time)."""

    def __init__(self, threads: int | None = None):
        quiet_libraries()
        if threads:
            import torch
            torch.set_num_threads(threads)
        self.kind: str | None = None
        self.model = None
        self._default_conds = None
        self._voice_cache: dict[tuple, object] = {}
        self._lock = threading.Lock()

    @property
    def sample_rate(self) -> int:
        return self.model.sr if self.model else 24000

    def ensure(self, kind: str) -> float:
        """Make `kind` the loaded model (unloading the other one to save RAM). Returns load seconds."""
        if self.kind == kind:
            return 0.0
        self.model = None
        self._voice_cache.clear()
        import gc
        gc.collect()
        log(f"loading {kind} model…")
        self.model, seconds = load_model(kind)
        self.kind = kind
        self._default_conds = self.model.conds
        log(f"{kind} model loaded in {seconds:.1f}s")
        return seconds

    def use_voice(self, ref: str | None, exaggeration: float = 0.5) -> float:
        """Select a voice: a reference clip path, or None for the model's built-in voice."""
        if not ref:
            self.model.conds = self._default_conds
            return 0.0
        path = Path(ref)
        key = (self.kind, str(path.resolve()), path.stat().st_mtime)
        if key in self._voice_cache:
            self.model.conds = self._voice_cache[key]
            return 0.0
        check_reference(path, self.kind)
        t0 = time.perf_counter()
        if self.kind == "turbo":
            self.model.prepare_conditionals(str(path))
        else:
            self.model.prepare_conditionals(str(path), exaggeration=exaggeration)
        self._voice_cache[key] = self.model.conds
        return time.perf_counter() - t0

    def _generate_chunk(self, text: str, p: GenParams):
        if self.kind == "turbo":
            wav = self.model.generate(text, temperature=p.temperature, top_p=p.top_p)
        else:
            wav = self.model.generate(
                text, temperature=p.temperature, exaggeration=p.exaggeration, cfg_weight=p.cfg
            )
        return wav.squeeze(0).numpy()

    def synthesize(
        self,
        text: str,
        params: GenParams,
        ref: str | None = None,
        on_progress: ProgressFn | None = None,
        on_chunk_log: Callable[[str], None] | None = None,
    ) -> GenResult:
        import numpy as np

        chunks = split_text(text, params.max_chars)
        if not chunks:
            raise ValueError("text is empty")
        with self._lock:
            load_s = self.ensure(params.model)
            voice_s = self.use_voice(ref, params.exaggeration)
            set_seed(params.seed)
            sr = self.model.sr
            gap = np.zeros(int(sr * params.gap), dtype=np.float32)
            pieces, gen_total = [], 0.0
            if on_progress:
                on_progress(0, len(chunks))
            for i, chunk in enumerate(chunks, 1):
                t0 = time.perf_counter()
                wav = self._generate_chunk(chunk, params).astype(np.float32)
                took = time.perf_counter() - t0
                gen_total += took
                if on_chunk_log:
                    secs = len(wav) / sr
                    on_chunk_log(f"[{i}/{len(chunks)}] {secs:5.1f}s audio in {took:5.1f}s ({took / secs:.2f}x real time)")
                pieces.append(wav)
                if i < len(chunks):
                    pieces.append(gap)
                if on_progress:
                    on_progress(i, len(chunks))
        audio = np.concatenate(pieces)
        return GenResult(
            sample_rate=sr,
            audio=audio,
            chunks=len(chunks),
            audio_seconds=len(audio) / sr,
            generate_seconds=gen_total,
            load_seconds=load_s,
            voice_seconds=voice_s,
        )
