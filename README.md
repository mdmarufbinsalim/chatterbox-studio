# Chatterbox Studio

A desktop app for Windows and Linux that generates speech offline: write a script, pick or clone a voice,
add expressions like `[laugh]` or `[sigh]`, and generate. Everything runs on your computer. After a one-time
model download, no internet connection is needed.

Built on [Chatterbox](https://github.com/resemble-ai/chatterbox) by Resemble AI (MIT license). This project is
not affiliated with Resemble AI.

## Install

These commands always install the newest release. After that, the app updates itself: when a new
version is out, the sidebar shows **Update available**, and **Update now** downloads it and restarts.

### Windows 10/11 (x64)

In PowerShell:

```powershell
$installer = "$env:TEMP\Chatterbox-Studio-Setup.exe"
Invoke-WebRequest -Uri "https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest/download/Chatterbox-Studio-win-x64.exe" -OutFile $installer
Start-Process $installer
```

The installer isn't code-signed yet, so Windows SmartScreen may warn. Choose **More info**, then
**Run anyway**.

### Linux (x64), any distro: AppImage

```bash
mkdir -p ~/Applications
curl -fL -o ~/Applications/Chatterbox-Studio.AppImage \
  https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest/download/Chatterbox-Studio-linux-x86_64.AppImage
chmod +x ~/Applications/Chatterbox-Studio.AppImage
~/Applications/Chatterbox-Studio.AppImage
```

AppImages need FUSE 2. If it doesn't start on Ubuntu, install it first: `sudo apt install libfuse2t64`
on 24.04 and newer, or `sudo apt install libfuse2` on 22.04.

### Debian / Ubuntu: .deb

```bash
curl -fL -o /tmp/chatterbox-studio.deb \
  https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest/download/Chatterbox-Studio-linux-amd64.deb
sudo apt install /tmp/chatterbox-studio.deb
```

Then open **Chatterbox Studio** from your app menu. In-app updates of the .deb ask for your password.

### First launch

The app downloads the Chatterbox Turbo voice model (about 3 GB) once, then works fully offline. It needs
about 6 GB of free RAM while generating.

You can also download the files by hand from
[Releases](https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest). Every push to `main`
builds new installers and replaces the previous release, so there is only ever one release: the latest build.

## Features

- **Text to speech** with a script editor: type `/` to insert an expression tag, and open **Advanced** for the voice, model and sliders
- **Voice cloning** from a 10 to 20 second clip, uploaded or recorded in the app, with a consent check
- **Six built-in voices** (Piper samples, male and female), with **Ryan** as the default. Each shows its license and source in the app; most are non-commercial only
- **Generation queue**, so long scripts are split into parts and you can keep working while it runs
- **History** of everything generated, with playback, search and WAV export
- **Two models:** Turbo (default, faster, expression tags) and Standard (exaggeration and pace controls)
- **In-app updates:** the app checks GitHub, shows **Update available**, and **Update now** installs it and restarts
- **Light and dark themes** (Light by default, or follow the system), and a layout that adapts to narrow windows
- Every clip carries Resemble's inaudible PerTh watermark

## How it works

```
apps/studio        Electron + React + Tailwind CSS desktop app (the UI and window)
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
