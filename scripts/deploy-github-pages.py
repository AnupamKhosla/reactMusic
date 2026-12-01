"""Put the plain-hosting build on GitHub Pages: https://anupamkhosla.github.io/reactMusic/ (owner, 1 Dec 2026:
"anupamkhosla.github.io/reactMusic still redirects to liveradio.space -- let it show the actual website then. our code
should work as frontendwebapp").

The repo's Pages site is published from the gh-pages branch (a "legacy" branch build), which until 1 Dec held the old
v1 React build with a CNAME file for liveradio.space. This script replaces the branch's files with dist/static built
for the /reactMusic/ folder (VITE_BASE, src/shared/base.ts), with no CNAME file, as one new commit on top (the old
builds stay in the branch's history). The gh-pages branch is also the repo's default branch, so it gets a short
README pointing to the site and to the source on main.

  npm run deploy:github                  # build for the folder, then this
  python3 scripts/deploy-github-pages.py # push the existing dist/static (it must be a /reactMusic/ build)

Uses the git login of whoever runs it. Working copy: tmp/gh-pages (gitignored).
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE_DIR = ROOT / "dist" / "static"
WORK = ROOT / "tmp" / "gh-pages"
REPO = "https://github.com/AnupamKhosla/reactMusic.git"
FOLDER = "/reactMusic/"

README = """# LiveRadio

Live radio from every country, free in the browser.

This branch holds the built site that GitHub Pages serves at https://anupamkhosla.github.io/reactMusic/.
The source code is on the [main branch](https://github.com/AnupamKhosla/reactMusic/tree/main).

Also at https://liveradio.anupamkhosla1993.workers.dev and https://liveradio.web.app.
"""


def git(*args: str) -> str:
    return subprocess.run(["git", "-C", str(WORK), *args], check=True, capture_output=True, text=True).stdout.strip()


def main() -> None:
    index = SITE_DIR / "index.html"
    if not index.exists():
        sys.exit("No dist/static: run `npm run deploy:github` (it builds first).")
    if f'src="{FOLDER}assets/' not in index.read_text():
        sys.exit(f"dist/static was not built for {FOLDER}: run `npm run deploy:github`.")

    if WORK.exists():
        shutil.rmtree(WORK)
    subprocess.run(["git", "clone", "--quiet", "--depth", "1", "--branch", "gh-pages", REPO, str(WORK)], check=True)

    for entry in WORK.iterdir():
        if entry.name == ".git":
            continue
        shutil.rmtree(entry) if entry.is_dir() else entry.unlink()
    shutil.copytree(SITE_DIR, WORK, dirs_exist_ok=True)
    (WORK / "README.md").write_text(README)

    git("add", "--all")
    if not git("status", "--porcelain"):
        print("gh-pages already has this build; nothing to push.")
        return
    source = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], check=True, capture_output=True, text=True).stdout.strip()
    git("commit", "--quiet", "-m", f"Site build from main {source} for anupamkhosla.github.io/reactMusic/")
    git("push", "--quiet", "origin", "gh-pages")
    print(f"Pushed to gh-pages: {git('rev-parse', '--short', 'HEAD')}. GitHub Pages publishes it in about a minute.")


if __name__ == "__main__":
    main()
