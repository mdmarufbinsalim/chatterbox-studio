# Chatterbox Studio

A desktop app for Windows and Linux that generates speech offline: write a script, pick or clone a voice,
add expressions like `[laugh]` or `[sigh]`, and generate. Everything runs on your computer. After a one-time
model download, no internet connection is needed.

Built on [Chatterbox](https://github.com/resemble-ai/chatterbox) by Resemble AI (MIT license). This project is
not affiliated with Resemble AI.

## Download

Get the latest build from [Releases](https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest):

| Platform | File |
|---|---|
| Windows 10/11 (x64) | `Chatterbox-Studio-<version>-win-x64.exe` (installer) |
| Linux (x64), any distro | `Chatterbox-Studio-<version>-linux-x86_64.AppImage` (`chmod +x`, then run it) |
| Debian / Ubuntu | `Chatterbox-Studio-<version>-linux-amd64.deb` |

Every push to `main` builds new installers and replaces the previous release, so there is only ever one
release: the latest build. The installers aren't code-signed yet, so Windows SmartScreen may warn on first run
(choose **More info**, then **Run anyway**).

## Features

- **Text to speech** with a script editor, one-click expression tags, voice and model pickers, and sliders
- **Voice cloning** from a 10 to 20 second clip, uploaded or recorded in the app, with a consent check
- **Generation queue**, so long scripts are split into parts and you can keep working while it runs
- **History** of everything generated, with playback, search and WAV export
- **Two models:** Turbo (default, faster, expression tags) and Standard (exaggeration and pace controls)
- Every clip carries Resemble's inaudible PerTh watermark

## How it works

```
apps/studio        Electron + React desktop app (the UI and window)
   │  JSON lines over stdin/stdout: a private pipe, no ports or network
   ▼
packages/engine    Python engine (cbx): loads Chatterbox, runs the job queue, stores voices and history
```

The app starts the engine as a hidden background process. In a release build, the engine is a bundled
executable, so users don't need Python installed.

Model weights (about 3 GB for Turbo, 3.2 GB for Standard) are **not** in the installer. The app downloads them
on first launch into its data folder, then works offline.

## Speed

On an Intel i5-12400 with no GPU, Turbo takes about 1.5 seconds of compute per second of audio, and Standard
about 3.4 seconds. Each loaded model needs about 6 GB of RAM. Details are in
[packages/engine/BENCHMARK.md](packages/engine/BENCHMARK.md).

## Development

Requirements: [uv](https://docs.astral.sh/uv/), Node.js 22+, and pnpm 11.

```bash
pnpm setup      # creates packages/engine/.venv (Python 3.12, CPU PyTorch) and installs JS dependencies
pnpm dev        # starts the app with hot reload; the engine runs from the dev virtualenv
```

On first launch the app asks to download Turbo. During development the models go to the standard
Hugging Face cache (`~/.cache/huggingface`).

Build installers on your own machine (each OS builds its own; the engine can't be cross-compiled):

```bash
pnpm dist       # freezes the engine with PyInstaller, then packages the app into apps/studio/release/
```

CI does the same on GitHub Actions ([.github/workflows/release.yml](.github/workflows/release.yml)) for
Windows and Linux on every push to `main`.

Useful engine commands for development:

```bash
cd packages/engine
uv run cbx say "Hello! [chuckle] Testing." -o test.wav    # one-off generation
uv run cbx bench --ref path/to/voice.wav                  # speed benchmark
```

## Where data is stored

| | Linux | Windows |
|---|---|---|
| Voices and history | `~/.config/Chatterbox Studio/data` | `%APPDATA%\Chatterbox Studio\data` |
| Models (release builds) | `~/.config/Chatterbox Studio/models` | `%APPDATA%\Chatterbox Studio\models` |

Use **Open data folder** in the sidebar to get there.

## Responsible use

Only clone voices you own or have the speaker's permission to use. Don't use this app to impersonate,
deceive or harass anyone.
