"""Freeze the engine into a standalone folder: dist/cbx-engine/cbx-engine(.exe).

Run from the repo root with:  pnpm build:engine
(or: uv run --project packages/engine --with pyinstaller python packages/engine/build_engine.py)

One-folder mode, not one-file: one-file would unpack ~1 GB to a temp folder on every launch.
"""

import shutil
import sys
from pathlib import Path

import PyInstaller.__main__

HERE = Path(__file__).resolve().parent

# Packages whose data files (model weights, assets, registries) must ship with the code.
DATA_PACKAGES = ["perth", "s3tokenizer", "librosa", "chatterbox", "pykakasi", "spacy_pkuseg"]

# Packages that check their own or their dependencies' installed versions at import time.
METADATA = [
    "chatterbox-tts", "transformers", "tokenizers", "huggingface-hub", "safetensors", "tqdm",
    "regex", "requests", "packaging", "filelock", "numpy", "pyyaml", "torch", "diffusers",
    "librosa", "resemble-perth", "s3tokenizer",
]

# Large packages Chatterbox pulls in as dependencies but never imports at runtime.
EXCLUDE = [
    "gradio", "gradio_client", "fastapi", "uvicorn", "starlette", "matplotlib", "IPython",
    "jupyter", "notebook", "tkinter", "pytest", "torch.utils.tensorboard", "tensorboard",
    "pandas.tests", "scipy.tests", "sympy.testing",
]


def main() -> None:
    for d in ("build", "dist"):
        shutil.rmtree(HERE / d, ignore_errors=True)
    args = [
        str(HERE / "engine_main.py"),
        "--name", "cbx-engine",
        "--onedir",
        "--noconfirm",
        "--clean",
        "--console",  # a console app on Windows: Electron hides the window and reads its stdio
        "--distpath", str(HERE / "dist"),
        "--workpath", str(HERE / "build"),
        "--specpath", str(HERE / "build"),
        "--paths", str(HERE / "src"),
        "--collect-submodules", "cbx",
        "--collect-submodules", "chatterbox",
    ]
    for pkg in DATA_PACKAGES:
        args += ["--collect-data", pkg]
    for pkg in METADATA:
        args += ["--copy-metadata", pkg]
    for mod in EXCLUDE:
        args += ["--exclude-module", mod]
    PyInstaller.__main__.run(args)

    exe = HERE / "dist" / "cbx-engine" / ("cbx-engine.exe" if sys.platform == "win32" else "cbx-engine")
    if not exe.exists():
        sys.exit(f"build failed: {exe} missing")
    size = sum(f.stat().st_size for f in exe.parent.rglob("*") if f.is_file())
    print(f"\nengine built: {exe}  ({size / 1e9:.2f} GB)")


if __name__ == "__main__":
    main()
