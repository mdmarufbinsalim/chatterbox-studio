"""Entry point PyInstaller freezes into the bundled `cbx-engine` executable."""

import multiprocessing

from cbx.cli import main

if __name__ == "__main__":
    multiprocessing.freeze_support()  # needed on Windows for frozen apps that use multiprocessing
    main()
