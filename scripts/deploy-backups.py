"""Put the plain-hosting build (dist/static) on LiveRadio's free backup addresses (owner, 1 Dec 2026: liveradio.space
lapses on 23 Dec; "create nice backup domains", "liveradio.web.app on Firebase ... you do it"). No Worker runs on
any of them, so they never count against the Workers limits and never send Worker error emails.

- Firebase Hosting, project the-live-radio (Spark plan, no billing, so it can never charge: 10 GB stored, 360 MB a day
  served, then Firebase stops serving for the rest of the day): liveradio.web.app (the main backup address; canonical
  links point at the Worker's liveradio.anupamkhosla1993.workers.dev since 1 Dec, src/shared/seo.ts), live-radio.web.app, the-live-radio.web.app, and each one's .firebaseapp.com twin.
  Firebase Hosting's REST API with the gcloud login of whoever runs it (no Firebase CLI, no key file), the same
  approach as chess-ai's scripts/firebase-site-deploy.py.
- Cloudflare Pages, static files only (free: unlimited requests for files): the-live-radio.pages.dev and
  radio-live.pages.dev, with the Wrangler login. Pages gets the build without 404.html, so every address answers 200
  with the frame (with a 404.html it would answer 404).

  npm run deploy:backups                       # build with the main address, then everything below
  python3 scripts/deploy-backups.py            # upload the existing dist/static to every address
  python3 scripts/deploy-backups.py --setup    # once: Firebase on the project and its sites

Wrangler always runs with --cwd dist/pages. On 1 Dec 2026 `wrangler pages project create` run from another folder
"delegated" to Workers, found the Next.js project in the shell's folder (musicsheets) and rewrote its config; a new
Pages project needs `--force` once, from a folder with no framework in it.
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE_DIR = ROOT / "dist" / "static"
PAGES_DIR = ROOT / "dist" / "pages"
WRANGLER = ROOT / "node_modules" / ".bin" / "wrangler"
PROJECT = "the-live-radio"
# The project's default site is its id; the others are extra sites of the same project (free names, 1 Dec 2026).
SITES = ["liveradio", "live-radio", "the-live-radio"]
PAGES_PROJECTS = ["the-live-radio", "radio-live"]
API = "https://firebasehosting.googleapis.com/v1beta1"
SKIP = ("404.html", ".nojekyll")

CONFIG = {
    # Every address the site has no file for gets the frame; the browser builds the page (status 200).
    "rewrites": [{"glob": "**", "path": "/index.html"}],
    "headers": [
        {"glob": "/assets/**", "headers": {"Cache-Control": "public, max-age=31536000, immutable"}},
        {"glob": "**/*.html", "headers": {"Cache-Control": "public, max-age=300"}},
    ],
}


def token() -> str:
    return subprocess.run(["gcloud", "auth", "print-access-token"], check=True, capture_output=True, text=True).stdout.strip()


def call(method: str, url: str, body=None, raw: bytes | None = None, tok: str = "", missing_ok: bool = False) -> dict:
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", f"Bearer {tok}")
    req.add_header("X-Goog-User-Project", PROJECT)
    req.add_header("Content-Type", "application/octet-stream" if raw is not None else "application/json")
    try:
        with urllib.request.urlopen(req, timeout=120) as res:
            return json.loads(res.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        # A project without Firebase answers 403 or 404 here, not "absent".
        if missing_ok and e.code in (403, 404):
            return {}
        sys.exit(f"{method} {url.split('?')[0]}: HTTP {e.code}: {e.read().decode()[:400]}")


def setup(tok: str) -> None:
    """Adds Firebase to the Google Cloud project (that also makes the default site) and the extra sites.
    The project was made with `gcloud projects create the-live-radio` (liveradio and live-radio were taken); a new
    project can answer 403 for a few minutes until its permissions settle."""
    project = call("GET", f"https://firebase.googleapis.com/v1beta1/projects/{PROJECT}", tok=tok, missing_ok=True)
    if not project.get("projectId"):
        op = call("POST", f"https://firebase.googleapis.com/v1beta1/projects/{PROJECT}:addFirebase", {}, tok=tok)
        for _ in range(30):
            state = call("GET", f"https://firebase.googleapis.com/v1beta1/{op['name']}", tok=tok)
            if state.get("done"):
                if "error" in state:
                    sys.exit(f"addFirebase: {state['error']}")
                break
            time.sleep(4)
        print("Firebase added to", PROJECT)
    have = {s["name"].rsplit("/", 1)[-1] for s in call("GET", f"{API}/projects/{PROJECT}/sites", tok=tok).get("sites", [])}
    for site in SITES:
        if site in have:
            print("site exists:", site)
            continue
        call("POST", f"{API}/projects/{PROJECT}/sites?siteId={site}", {}, tok=tok)
        print("site created:", site)


def files() -> dict[str, bytes]:
    out = {}
    for path in sorted(SITE_DIR.rglob("*")):
        if path.is_file() and path.name not in SKIP:
            out["/" + path.relative_to(SITE_DIR).as_posix()] = gzip.compress(path.read_bytes(), compresslevel=9, mtime=0)
    return out


def firebase(site: str, blobs: dict[str, bytes], tok: str) -> None:
    version = call("POST", f"{API}/sites/{site}/versions", {"config": CONFIG}, tok=tok)["name"]
    listing = {rel: hashlib.sha256(blob).hexdigest() for rel, blob in blobs.items()}
    by_hash = {listing[rel]: blob for rel, blob in blobs.items()}
    res = call("POST", f"{API}/{version}:populateFiles", {"files": listing}, tok=tok)
    needed = res.get("uploadRequiredHashes") or []
    for h in needed:
        call("POST", f"{res['uploadUrl']}/{h}", raw=by_hash[h], tok=tok)
    call("PATCH", f"{API}/{version}?update_mask=status", {"status": "FINALIZED"}, tok=tok)
    call("POST", f"{API}/sites/{site}/releases?versionName={version}", {}, tok=tok)
    print(f"released https://{site}.web.app ({len(needed)} of {len(by_hash)} files uploaded)")


def pages() -> None:
    shutil.rmtree(PAGES_DIR, ignore_errors=True)
    shutil.copytree(SITE_DIR, PAGES_DIR, ignore=shutil.ignore_patterns(*SKIP))
    for name in PAGES_PROJECTS:
        cmd = [str(WRANGLER), "--cwd", str(PAGES_DIR), "pages", "deploy", str(PAGES_DIR), "--project-name", name,
               "--branch", "main", "--commit-dirty=true"]
        subprocess.run(cmd, check=True)
        print(f"released https://{name}.pages.dev")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--setup", action="store_true", help="add Firebase and the sites, then stop")
    args = ap.parse_args()
    tok = token()
    if args.setup:
        setup(tok)
        return
    if not (SITE_DIR / "index.html").exists():
        sys.exit("No build in dist/static: npm run deploy:backups builds it.")
    blobs = files()
    print(f"{len(blobs)} files, {sum(len(b) for b in blobs.values()) / 1e6:.1f} MB gzipped")
    for site in SITES:
        firebase(site, blobs, tok)
    pages()


if __name__ == "__main__":
    main()
