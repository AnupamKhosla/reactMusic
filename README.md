# LiveRadio (v3, light)

Live radio from every country, free in the browser: https://liveradio.web.app, and the full site (the Worker) at
https://liveradio.anupamkhosla1993.workers.dev, the main address since 1 Dec 2026. Also on live-radio.web.app,
the-live-radio.web.app, the-live-radio.pages.dev, radio-live.pages.dev and https://anupamkhosla.github.io/reactMusic/;
https://liveradio.space until it lapses on 23 Dec 2026.

v3 (branch `v3-light`, 18–19 Nov 2026) keeps every page and address of v2 but drops React and React Router: the
pages are plain template functions that build HTML strings, run by the Worker for direct visits and by the browser
for pages opened inside the site. Why: v2 needed 15–45 ms of Worker CPU per fresh page against the free plan's
10 ms, and Cloudflare stopped thousands of requests a day (18 Nov). v3 builds a page in 0.04–0.2 ms (3 ms for the
very first page of a new Worker instance), measured on the Mac with `npm run bench`.

## How v3 works

```
src/shared/   templates for every page (html.ts, ui.ts, layout.ts, pages/*), the address table (router.ts),
              the station directory client (radio.ts), SEO tags (seo.ts). Runs in the Worker AND the browser.
src/worker/   the Worker: pages, edge cache, sitemaps, robots.txt, /api/collect, /dashboard (index.ts)
src/client/   the browser script: page changes inside the site, player, favourites, dial (main.ts)
src/styles.css
```

- **Direct visit (address typed, link from Google, reload):** the Worker matches the address (`router.ts`), asks
  the directory for the data, fills the page's template and sends finished HTML with every SEO tag. The page
  carries `<script id="lr-state">` with `"rendered": "server"`, the stations on it and when it was built.
- **The browser script** sees `"server"` and leaves the content alone (no React-style "hydration": it doesn't
  rebuild anything). It only adds one click listener and sets attributes for this visitor: which station plays,
  which hearts are filled (`sync.ts`).
- **Clicking a link inside the site:** the browser asks the directory for the next page's data itself (the Worker
  is not involved), builds the page with the same templates, and only then changes the address (History API) and
  shows it. Meanwhile the current page stays and a thin red bar shows after 150 ms. Back/Forward show pages seen
  in the last 5 minutes at once. The document is never reloaded, so the player keeps playing (`nav.ts`).
- **Errors everywhere:** a directory that doesn't answer gives the "station list is busy" page (503, never
  cached, with Try again); unknown addresses give a real 404; redirects (old v1 addresses, renamed stations) are
  301s on the Worker and `replaceState` in the browser; a page that takes over 12 s counts as busy.
- **Caching (like Next.js incremental static regeneration), since 21 Nov 2026 Cloudflare's Workers Cache:**
  Cloudflare's cache sits in front of the Worker (`"cache"` in wrangler.jsonc). A cached page is answered without
  running the Worker at all: no CPU. Each data centre has its own cache, and all of them share an upper tier, so one
  build serves every country.
  - A copy younger than its edge time (10 min for lists, a day for fixed pages, 5 min for search) is served as it is.
  - An older one is still served at once for up to an hour (a day for fixed pages), and Cloudflare runs the Worker
    in the background to rebuild it. If that rebuild fails (the directory down), the old copy stays.
  - Each deploy starts a fresh cache: the version is part of the key.
  - Headers: pages state one Cache-Control string (`seo.ts`). The Worker sends browsers `max-age=60` and puts the
    edge's part in `Cloudflare-CDN-Cache-Control`, which Cloudflare removes before the browser sees it.
  - The key is the path and query only (no host, country or user agent). So these say `no-store`/`private`: the
    www redirect, scanner and bot answers, the loading page, and the home page without `?country=` (it opens on the
    visitor's own country, and only it carries that country in its page state).
  - Costs:
    - a visit that gets the loading page leaves nothing cached; the next visit builds the page in time, because the
      directory's answers are then in Cloudflare's cache;
    - crawler visits served from the cache aren't counted on the dashboard;
    - every request (static files included) counts toward the free plan's 100,000 a day.
  - Check: `node tmp/site-check.mjs https://liveradio.space` (gitignored helper; `cf-cache-status` MISS then HIT).
  Backstop in the browser: a page more than 10 minutes old is rebuilt there in the background and only the parts
  that changed are updated (`morph.ts`); if nothing changed, nothing moves.
- **Plain hosting without a Worker** (GitHub Pages or any file server): `npm run build:static` writes `dist/static`
  with the same script and an empty frame as `index.html` and `404.html` (`"rendered": "shell"`). The browser
  then builds whatever page the address names, showing a skeleton only if that takes over 500 ms. Limits there:
  crawlers that don't run JavaScript see an empty page, deep addresses answer with HTTP 404 (the page still
  shows), and there's no visit counting or dashboard. Test it with `node scripts/serve-static.ts`.
  It can sit in a folder: `VITE_BASE=/reactMusic/` puts the folder in front of every file and link
  (`src/shared/base.ts`: the `html` template adds it to `href`/`action`/`src`, the router strips it). That is the
  GitHub Pages copy, https://anupamkhosla.github.io/reactMusic/ (`npm run deploy:github`, 1 Dec 2026).
  The build sets `VITE_STATIC=1`, so the browser sends no stats there (no `/api/collect` behind it).
- **Backup addresses (live since 1 Dec 2026; liveradio.space expires 23 Dec):** the plain build on five free
  addresses, none running a Worker: **liveradio.web.app** (the main one: canonical links and the "This is a mirror
  of …" line on the others point to it), live-radio.web.app, the-live-radio.web.app (Firebase project
  `the-live-radio`, Spark plan, no billing; each also answers on .firebaseapp.com), the-live-radio.pages.dev and
  radio-live.pages.dev (Cloudflare Pages, static files only). Every address answers 200 and the browser builds the
  page. Update all of them with `npm run deploy:backups` (`scripts/deploy-backups.py`: Firebase through its REST API
  with the gcloud login, Pages with Wrangler). Run Wrangler only with `--cwd` inside this repo: on 1 Dec
  `wrangler pages project create` started in another project's folder rewrote that project for Cloudflare.
- Static files (script, stylesheet, fonts, icons, manifest) are Cloudflare static assets: free and never run the
  Worker. The browser script is 27 KB compressed; hls.js (180 KB) loads only for HLS stations.

## What v2 changed from v1 (still true)

- **Real pages, rendered on the server.** `/country/india`, `/genre/jazz`, `/language/hindi`,
  `/station/<name>-<id>`, `/top`, `/countries`, `/genres`, `/languages`, `/search?q=`, `/favorites`, `/about`,
  `/privacy`. Search engines get finished HTML with a title, description, canonical link, Open Graph/Twitter
  tags and JSON-LD (WebSite, BreadcrumbList, ItemList, RadioStation) on every page.
- **History API navigation.** Moving between pages never reloads the document, so the player keeps playing.
  Back/forward, bookmarks and shared links all work.
- **One persistent player** at the bottom: play/pause, previous/next through the list it was started from,
  favourite, volume, lock-screen and headphone controls (Media Session), HLS streams, plain error messages.
- **Favourites and recently played** stay in the visitor's browser (no account).
- **SEO plumbing:** `/sitemap.xml` (pages, countries, genres, languages, the 5,000 most listened-to stations),
  `/robots.txt`, `/manifest.webmanifest`, 301s from v1 addresses and from alternate slugs
  (`/country/in` → `/country/india`), real 404s, `noindex` on search results and re-sorted lists, internal
  links between related countries, genres and languages.
- **Visitor dashboard** at `/dashboard` (password): see below.
- **The dial (home page):** countries on a lit radio dial with a red needle. Grab and drag it with the mouse,
  swipe it, or use the arrow buttons or arrow keys; the country that comes to rest under the needle is tuned and
  its stations are listed below, on the same page, with the address updated to `/?country=<slug>` (Back and
  shared links work, like v1's `pushState` search). It opens on the visitor's own country.
- **Station cards:** the whole card opens the station page in place; Cmd/Ctrl-click opens a new tab.
- **Skeletons:** pulsing placeholders while a page, a list page or the dial's stations load (still when the
  visitor prefers less motion), like v1's loading cards.
- **Design:** "tuning dial in print": warm paper, black ink, one red needle; Fraunces / Instrument Sans /
  IBM Plex Mono, self-hosted (no Google Fonts call). Dark scheme follows the device. Every text and control
  colour meets WCAG 2.2 AA in both schemes: `node scripts/contrast.mjs` measures them (dial text 8.6–16:1).
  The logo was traced from an AI-generated raster into a 600-byte SVG (`public/icon.svg`, `public/favicon.svg`).

## Run it locally

```sh
npm install
cp .dev.vars.example .dev.vars      # local dashboard password
npm run db:local                    # creates the local stats tables
npm run dev                         # builds the browser script, then http://localhost:8787 (no edge cache)
```

(`npm run dev` doesn't rebuild the browser script on changes: run `npm run build` again, or `npx vite build
--watch` in a second terminal.)

Checks:

```sh
npm run typecheck                                  # browser + shared code, then the Worker (two configs)
npm run bench                                      # page build time and HTML size on this Mac
bash scripts/smoke.sh http://localhost:8787        # every page type: status, title, canonical
npm run build:static && node scripts/serve-static.ts   # the no-Worker version on http://localhost:8788
node scripts/contrast.mjs                          # WCAG 2.2 contrast of every colour pair, both schemes
node scripts/cpu-check.mjs https://liveradio.space # live CPU ms per page (reads `wrangler tail`)
```

(`smoke.sh` asks for `/dashboard` as curl, which the Worker answers with 404 on purpose; it opens in a browser.
`nav-check.mjs`, `dial-check.mjs` and `shots.mjs` were written for v2 and need the `playwright` package.)

## Data and storage

- Station data: the free, community-run Radio Browser directory (`src/shared/radio.ts`), read by the Worker and,
  for pages opened inside the site, by the visitor's browser (it allows that). Its mirrors are discovered at run
  time; the Worker's requests are cached by Cloudflare (`cf.cacheTtl`) and both keep answers in memory.
- Stats: Cloudflare D1 (SQLite), tables in `migrations/0001_stats.sql`.

## The visitor dashboard (`/dashboard`)

Answers "do real people come, and do they listen?":

- Real people, visits, listeners, total and per-listener listening time, people who came back on another day,
  pages per visit, and the change against the previous period. Ranges: today, 7, 30, 90 days.
- Right now: people on the site and people listening.
- A daily chart; where visitors came from (Google, Facebook, Reddit, `utm_source`…); countries; first page;
  pages viewed; devices; the stations people listened to and for how long; searches (a search with 0 results
  is a station people want that we don't have); how often a stream fails and why.
- All visits split into real people, visits with no interaction, and bots (by kind), and how often Google,
  Bing, the AI crawlers and SEO tools fetch pages.

"Real person" = a visit with a real tap, click, key press or scroll, from a browser that isn't a known bot,
an automated/remote-controlled browser or a hosting company's network. No cookies and no IP addresses are
stored; a random id in the visitor's browser tells new from returning visitors (session-only when the browser
sends Global Privacy Control). Anyone can switch counting off for their browser on `/privacy`; switch it off
in your own browsers on `/dashboard` so your visits don't count.

## Going live (all on free plans)

State on 2026-11-17:

1. Done: `wrangler login`; D1 database `liveradio` created (its id is in `wrangler.jsonc`); `npm run db:remote`
   applied the stats tables; `npm run deploy` deployed the Worker.
2. Done: liveradio.space added to Cloudflare as a Free-plan zone. Its DNS records were imported (the old GitHub
   Pages A records, `www`, the `_dmarc` and google-site-verification TXT records); Always Use HTTPS is on; the
   Worker serves `liveradio.space/*` and `www.liveradio.space/*` (`routes` in `wrangler.jsonc`; www redirects
   to the bare domain).
3. Done: at GoDaddy (the registrar; the domain **expires 23 Dec 2026**; DNSSEC off) the nameservers were set to
   `damon.ns.cloudflare.com` and `paige.ns.cloudflare.com`. Until the switch reaches everyone (minutes to a
   day), some visitors still get the old GitHub Pages site; both work, and v1 addresses 301 to v2 pages.
   `node scripts/wait-nameservers.mjs` waits until the registry and the site have switched.
4. **Owner:** the dashboard password: `npm run set-password`. A Mac dialog asks for it twice with the typing
   hidden (8+ characters) and saves it on Cloudflare as the Worker's `STATS_PASSWORD` secret; it is never printed
   or stored in the repo. Run it again any time to change the password. Until it is set, `/dashboard` stays locked.
5. Done, 17 Nov: the zone is active and the site is live (smoke test passes on liveradio.space; www and http
   301 to https://liveradio.space). In Google Search Console (domain property, verified by its TXT record)
   `https://liveradio.space/sitemap.xml` is submitted (status Success), and indexing was requested for `/`,
   `/countries`, `/genres`, `/languages` and `/top`.
6. Left, on the owner's yes: turn off GitHub Pages for the old repo (nothing reaches it once DNS caches expire;
   it's only cleanup).

### Sitemap stages (owner, 2026-11-17)

Google gets the site in steps, so a new domain with thousands of look-alike station pages isn't taken for spam:
the main pages first, more only once most of them are indexed. `SITEMAP_STAGE` in `src/worker/sitemap.ts`
decides what `/sitemap.xml` lists:

| Stage | `/sitemap.xml` lists | About |
| --- | --- | --- |
| 1 (now) | `main.xml`: the 6 hubs, the 20 biggest countries, 20 well-known genres, 10 biggest languages | 56 addresses |
| 2 | every hub, country and language page | ~410 (224 countries, 182 languages on 17 Nov) |
| 3 | + every genre page with 20+ stations | +~580 |
| 4, 5, … | + one station file (500 stations) per stage, 10 files in all | +500 each |

Move up one stage (edit the number, deploy) only when Search Console's Pages report shows most of the current
stage indexed, and not more than about once a week. Pages outside the sitemap still work and are linked from the
site; they are just not pushed to Google.

`workers_dev` is on again since 1 Dec 2026: https://liveradio.anupamkhosla1993.workers.dev is the main address
(canonical links, sitemaps, the "mirror of" line on every other copy), so the same Worker keeps the site running after
liveradio.space lapses on 23 Dec (owner: "doesnt cloudlfare allow using this free domain on same archetecture and
letting main domain expire?"). liveradio.space shows the same pages until then, with canonical links to workers.dev.
Free: workers.dev costs nothing; both addresses share the one Worker's 100,000 requests a day. Preview addresses stay
off (`preview_urls`). It was off from 17 Nov to avoid duplicate pages while liveradio.space was the main address.

Free-plan limits: Workers 100,000 requests a day and 10 ms of CPU per request; D1 5 million reads and 100,000
writes a day, 5 GB. Measured on 17 Nov (`node scripts/cpu-check.mjs <url>`): a page served from the edge cache
costs 0–1 ms; a page rendered fresh costs 20–40 ms, and the first request of a new Worker instance 60–80 ms.
Cloudflare let every one of them through (outcome "ok"); it tolerates occasional overruns but may stop a Worker
that is over the limit all the time with error 1102. The edge cache keeps most visits at 0–1 ms. If 1102 errors
ever show up in the Worker's logs, the cure is rendering less per page (or the paid plan, the owner's call).

18 Nov 2026: Cloudflare's "Workers CPU limit exceeded" email (1,000+ a day). Last 24 h: 32,708 Worker requests,
2,931 stopped for CPU (9%, mostly `?sort=` list pages). By user agent: GPTBot 26,440 (77%, nearly all distinct
`/station/…` pages, so every one missed the edge cache and was rendered fresh), a config-file scanner from NL
(`TLM-Audit-Scanner`) 4,292 probing `.env`/`.php`/`.json` paths that each rendered the full 404 page, AhrefsBot
1,316, and only a few hundred people. Fixes: robots.txt shuts out GPTBot (OAI-SearchBot and ChatGPT-User stay
allowed) and `?sort=` copies for every crawler; the Worker answers scanner names and probe paths with a plain 404/403
before any rendering; /dashboard returns 404 to crawlers and isn't named in robots.txt. Figures came from the
dashboard's GraphQL analytics (`workersInvocationsAdaptive`, zone `httpRequestsAdaptiveGroups` by userAgent).

19 Nov 2026, ~14:40 IST check (dashboard Metrics and Security → Analytics; the in-page GraphQL call now answers 403):
last 24 h 29.6k Worker requests and 1.36k CPU-limit errors, all from the two versions before 57e85fef (deployed
~01:30 IST); 57e85fef had 9k requests, 0 errors, median CPU 7 ms. GPTBot (74.7.242.26, Microsoft AS8075) sent 17.1k
of the day's requests and none after 01:16 IST, so robots.txt worked. The steady load now is AhrefsBot from OVH
Canada, about one `/station/…` page every 6 s (~14k a day). Account usage that UTC day: 5,837 of 100,000 by 14:40 IST.

20 Nov 2026, ~14:30 IST check, after a second "Workers CPU limit exceeded" email (sent 19 Nov 19:59 IST). That email
is a daily summary of the 24 h before it, so it still counted the old versions' errors from before 57e85fef went live
(18 Nov 19:40 UTC = 19 Nov 01:10 IST). Worker Metrics: last 24 h 13.7k requests, 0 errors, median CPU 5.8 ms; last
7 days 3.47k errors, all on 18–19 Nov before 57e85fef. No CPU email on 20 Nov. The only other app on the account,
the chessai-site Pages project, had 0 Functions requests. Account usage at 14:30 IST: 4,697 of 100,000 requests.
Cloudflare also wrote (20 Nov) that Observability moves to volume pricing on 1 Dec 2026; on the free plan that means
no charges, only that log ingestion pauses after 0.5 GB a day.

1 Dec 2026, ~14:00 IST check (owner: "our workers have been failing"). Gmail: no CPU-limit mail after 19 Nov; the
other Cloudflare mails are the Observability notice (again, 1 Dec) and the 27 Oct Tunnel notice (the e2-micro's
cloudflared is 2026.10.7, above the 2026.10.2 it asks for; that tunnel serves the e2-micro's sites, not this one). Worker Metrics, last 30 days: 191k requests, 3.35k errors, all "Exceeded CPU Time Limits"
on versions 2dce2194 (3k) and ff615606 (500) of 18–19 Nov; the live version 29a16812 (21 Nov) has 0. Last 24 h:
5.24k requests, 0 errors, median CPU 6.5 ms. The 30 Nov bump was ClaudeBot (216.73.216.134, US): AI Crawl Control
shows 50.73k ClaudeBot requests in 7 days, all 2xx (Googlebot 1.03k), ~42k of them cache misses between 05:30 and
11:30 IST on 30 Nov. Not in robots.txt's block list (src/worker/sitemap.ts). Since ClaudeBot's whole week was 50.7k,
no day reached the 100,000-request free limit. Blocking it waits for the owner (docs/requests.md, 1 Dec).

Why pages cost 5–28 ms of live CPU when a page builds in under 1 ms (20 Nov 2026). `wrangler tail`, 32 live requests
in 14 minutes, all AhrefsBot: station pages 4–13 ms, country pages 5–28 ms (9 of 14 over 10 ms, all let through),
/genres and /languages 9–11 ms, robots.txt and cache hits 0–2 ms. The Worker bundle (`wrangler deploy --dry-run`)
timed on the Mac in a fresh Node process, with the directory's answers replayed (`tmp/worker-cpu.mjs`, scratch):

| Page | first request on a new Worker copy | 2nd request | warmed up |
| --- | --- | --- | --- |
| station | ~7 ms | 1.1 ms | 0.3–0.5 ms |
| station, if it didn't need the country/genre/language lists | ~4.5 ms | 1.0 ms | 0.5 ms |
| country (48 stations, 115 KB page) | ~7.4 ms | 1.7 ms | 0.9 ms |
| /about (no directory data) | ~1.9 ms | 0.7 ms | 0.6 ms |

A Cloudflare core does this work about 3× slower than the Mac. The traffic is thin (one request every few seconds
to minutes) and spread over many Cloudflare servers, so most requests are the first on their Worker copy: V8 compiles
each function the first time it runs and runs it slowly until it is warm, and the copy must first download and
process the country (13 KB), language (31 KB) and genre (23 KB) lists, ~1,300 names turned into slugs. A cold
profile has no single hot spot (slugify, JSON, templates and GC each under 1 ms on the Mac).

Measured on Cloudflare the same day with two throwaway workers.dev Workers (deleted afterwards; scripts in the
gitignored `tmp/cfprobe/` and `tmp/probe-run.mjs`):
- Start-up CPU is not billed to requests. A fixed workload cost 8–15 ms when run inside a request, and 0 ms on the
  first request of a new copy that had just run it in its global scope (two new copies, two deploys). Start-up has
  its own limit, 1 s; the site's start-up is 6 ms (`wrangler deploy` prints it).
- The site's own bundle plus a per-copy request counter, 5 fresh deploys: the first request on a new copy cost
  22–46 ms (median 28) for station and country pages, later requests 5–12 ms (median 7). Every one was let through.
  Cloudflare's CPU figures vary about 2× for identical work, so single readings mean little.
- Warming the page code up at start-up (building a station and a country page from made-up stations, start-up
  6 → 12–14 ms) made no measurable difference: first requests 16–34 ms (median 30). Not worth doing.
- Where a new copy's first request goes (medians, separate throwaway Workers): the 8 directory calls of a station
  page, fetched and read, 4 ms (same on later requests); /about as the first request 8 ms (later 2), so a new copy
  pays ~6 ms extra even with no data; a station page with the three lists emptied 12 ms (later 3), though that also
  skipped 2 of its 3 similar-station searches (no known genre), so it understates what the lists alone cost. The
  three lists: fetched and read 2 ms; plus names and link addresses for all 1,418 entries 10 ms with plain string
  code, 12 ms with the site's code (accent removal and the engine's country names make little difference). So going
  through every entry is ~8–10 ms, about a third of a new copy's first request, though a station page uses at most
  13 entries and the language list keeps 250 of 594. That string work runs ~6× slower on Cloudflare than on the Mac.
- Top-level code may not fetch: Cloudflare's runtime blocks fetch(), timers and random numbers outside a handler
  ("Disallowed operation called within global scope"; checked locally with `wrangler dev`,
  `tmp/cfprobe/globalfetch/`). So the lists can only be fetched inside a request, as they are now (once per copy,
  kept 1 h by remember() in radio.ts).
- The 10 ms limit is applied per copy, with leeway: Cloudflare's limits page (read 20 Nov) says each isolate has
  "some built-in flexibility" for running over now and then, and stops it if it goes over consistently. That fits
  what we saw: no stops since 19 Nov 01:10 IST, when only a copy's first request and a few others go over; on
  18 Nov, when nearly every page went 15–45 ms, 9% were stopped. How much leeway isn't published, so the target is
  most requests on a copy well under 10 ms.

Changes made from those findings (20 Nov 2026 evening). Each one was checked to give byte-identical pages (27 pages
against the previous commit's code, `tmp/compare-pages.mjs`, and the page frame on 16 paths, `tmp/frame-compare.mjs`):
- Lists (radio.ts, names.ts): a country's name and link address and a genre's or language's display label are
  worked out only when a page uses them (lazy getters); entries that would be dropped are dropped before any string
  work; slugify skips accent removal for plain ASCII names (verified the same on 2,711 real names, 300k random strings
  and all 65,536 single characters).
- Bot check (analytics.ts): isbot is one very large pattern the engine compiles to fast code on its second use. It
  now runs twice at start-up, so a new copy's first two requests no longer pay ~1.6 ms (Mac) for it; now ~0.01 ms.
- Page frame (layout.ts): header, footer and icon sprite are the same on every page except which menu entry is lit,
  so all 6 versions are built at start-up and a page only joins strings: first request 369 → 136 µs on the Mac,
  later ones 45 → 15 µs.
- Directory servers (radio.ts): the two known mirrors (de1, de2) are tried first and the directory's server list is
  fetched only if both fail, which saves one call per new copy. Each mirror gets 2.5 s and a whole call at most 8 s,
  so when the directory is down a visitor sees the "try again" page after ~6.5 s (it was up to 18 s: a 3 s server
  list, then 3 mirrors × 5 s). Tested with a fake network (`tmp/mirror-test.mjs`): known up → 1 call; both known
  down → answered by a listed mirror after 5 s; all down → gives up at 6.5 s.
- Measured on Cloudflare (`tmp/probe-compare2.mjs`, old and new deployed in turn to a throwaway Worker, 3 requests per
  fresh copy) with the list and bot-check changes: first request on a new copy, old 30/20/19/36/35 ms, new
  28/20/17/28/16 ms. Cloudflare's readings vary ~2× for the same work, so this shows a trend, not an exact saving.

Lists saved at deploy time (21 Nov 2026). Measured on Cloudflare (`tmp/probe-compare3.mjs`, the site's code against
the same code with the three lists answered empty): station pages on a new copy's first request 16/33/32 ms with the
lists, 15/11/11 ms without; later requests 5–14 ms with, 4–8 ms without. So `npm run deploy` now first runs
`scripts/fetch-lists.ts`, which saves the directory's country, language and genre lists to `data/lists.json` (in git;
if the directory doesn't answer, the saved copy is kept), and the Worker works the lists out completely at start-up
(`preloadLists` in radio.ts), which isn't billed. Requests never fetch or process the lists. Pages built this way
were byte-identical to pages built from fetched lists (`PRELOAD=1 node tmp/compare-pages.mjs`). The trade-off: the
station counts on /countries, /genres, /languages and in the sitemap are as of the last deploy, and a genre or
language that newly passes the thresholds appears after the next deploy. The browser still fetches the lists live
for pages opened inside the site.

What a visitor waits for when the directory is slow or down (owner, 21 Nov 2026: "if api doesnt answer good in 1
sec then send front end webapp"). A page in Cloudflare's cache is sent at once (it may be up to an hour old while a
fresh copy is built in the background). A page not in the cache gets 1 s (SHELL_AFTER_MS in src/worker/index.ts):
if it isn't built by then, the visitor gets the site's frame with a loading skeleton (`"rendered": "shell"`, not
cached, header X-Page-Shell: 1) and the browser builds the page itself from the directory, as on plain hosting; it
shows "try again" if that takes over 8 s (PAGE_TIMEOUT_MS in nav.ts). The Worker keeps building the page after
sending the shell and caches it for the next visitor. Crawlers (crawlerName) always wait for the finished page,
since they read it for search results. Tested on Cloudflare with a throwaway Worker that delays every directory
call (`tmp/cfprobe/slow/`): visitor with a 2 s directory → shell after 1.2 s; Googlebot → full page; normal speed →
full page. Station pages also ask for the lists and the country's popular stations at the same time as the station
itself, instead of one after another.

Where every page type stands, and where its CPU goes (21 Nov 2026, code of commit e8df6bc). Measured on Cloudflare
with throwaway workers.dev Workers (deleted afterwards; `tmp/probe-pages.mjs`, `tmp/probe-ab.mjs`): each deploy makes
new copies, then 3 uncached pages of one type are asked for; CPU from `wrangler tail`, in whole ms.

| Page | first request on a new copy | later requests |
| --- | --- | --- |
| robots.txt | 0, 0 | 0 |
| about | 6, 2, 3, 1, 2, 2, 3 | 0–3 |
| /countries, /genres, /languages | 4–7 | 1–3 |
| genre | 9, 8 | 4–6 |
| country | 8, 12 | 5–6 |
| language | 12, 10 | 5–7 |
| search | 10, 15, 16 | 3–6 |
| home | 15, 15, 9, 9, 15, 7 | 2–6 |
| station | 12, 16, 15, 13, 10, 18 | 5–9 |

So only a copy's first request goes over 10 ms, on station, home, search and language pages. robots.txt at 0 ms on a
first request means Cloudflare adds no fixed cost for a new copy and the request checks (address, scanner patterns,
bot check) cost nothing measurable; the extra is the site's own code running for the first time. From India the
directory often takes over 1 s for a station page, so most station test requests got the loading page.

Same-time comparisons on Cloudflare (3 rounds, variants deployed in turn to one Worker), medians:
- Warming the page code up at start-up (every page type's template and the page frame run once in top-level code with
  real data cut to 3 items, `tmp/cfprobe/warm2/`): station first 13 → 14 ms, home 9 → 7, about 2 → 2; later requests
  no better. No gain, as on 20 Nov, so not done. (A Response can't be made at start-up: "Disallowed operation called
  within global scope"; the templates and frame did run, checked with `wrangler dev`.)
- Without the edge cache (LOCAL_DEV=1 skips cache.match / cache.put): station first 13 → 10 ms, later 6 → 3; home
  and about no clear change. So the cache calls cost up to ~3 ms on a station page, but they are what make a repeat
  visit cost ~1 ms, so they stayed then (replaced by Workers Cache the same day, below).

Where a page's CPU goes, part by part: Cloudflare can't show it (a Worker's clock doesn't move while its code runs),
so the split is from the Mac (`tmp/page-parts.mjs`: the exact Worker bundle in fresh Node processes, recorded
directory answers, V8's sampling profiler; median of 5; Node's own URL/Request/Response code left out, since
Cloudflare has those built in). Station page, first request, ~2.6 ms of the site's own code on the Mac: building the
page's HTML 29%, reading the directory's answers 14%, turning them into stations 13%, page logic (genre and language
lookups, duplicates, cards) 14%, edge cache key/lookup/store 10%, page frame and page-state JSON 6%, response and
first-run compiling 14%. On home (161 KB page) the HTML is the biggest part too (1.4 of ~3.4 ms). The next cuts, by
size: smaller HTML (a station card repeats long lists of style classes: station page 44 KB, country 125 KB, home
161 KB), and asking the directory for fewer stations (a station page reads 39 to show 12; home reads 36 trending to
show 12).

Measurement runs take 1–2 minutes at most (owner, 21 Nov 2026: "keep tests like this 1-2 mins long max"): one probe
round of 2–3 variants, or a 60–90 s `wrangler tail`. More samples only after asking. Whole-ms CPU readings vary about
2×, so say how sure a short run is instead of making it longer.

Switch-off test on Cloudflare (21 Nov 2026, `tmp/cfprobe/switch/`, stopped after 3 rounds). The site's code is deployed
to a throwaway Worker with parts turned off by settings: the directory's answers built in (no network, no loading page),
no edge cache, and no station/home HTML (a one-line body). CPU in ms on a new copy's first request:

| Variant | station | home |
| --- | --- | --- |
| everything on (real network) | 9, 8 | 9, 14 |
| answers built in | 9, 6, 7 | 13, 5, 6, 6 |
| … and no edge cache | 7, 6 | 8, 8, 7 |
| … and no HTML (cache on) | 7, 4, 5 | 8, 3, 4, 4 |
| … no HTML and no cache | 6, 7, 6 | 3, 3, 4, 6 |

Later requests on the same copy: 2–4 ms in every variant. On a station page about 6 ms is left with network, cache and
HTML all off. That is the remaining code running for the first time in a new copy: reading and shaping the answers,
page logic, the frame and the response. The HTML costs about 2 ms and the cache 0–1 ms. On home the HTML is the
biggest part, about 2–3 ms. These roughly match the Mac's shares above (station HTML 29% of ~7 ms ≈ 2 ms; cache 10%
≈ 0.7 ms). So Mac proportions can be used to rank parts. Absolute Cloudflare ms on a first request are about 3× the
Mac's.

Cloudflare's cache in front of the Worker ("Workers Cache", from Cloudflare's docs, 21 Nov 2026). The zone's normal
cache sits behind a Worker: the Worker always runs first. That is why the site had its own cache code (`cached()`
above). Workers Cache works the other way round. With `"cache": { "enabled": true }` in wrangler.jsonc (needs Wrangler
4.69+; the project has 4.164), Cloudflare checks the cache before the Worker runs.
- A hit doesn't run the Worker at all: no CPU, so nothing can go over 10 ms.
- There are two tiers: each data centre has its own, and all of them share an upper tier. So one build serves every
  country.
- Misses for the same address that arrive at the same time run the Worker only once.
- By default the key holds the deploy version, so each deploy starts with fresh pages.

Switched on 21 Nov 2026 with the owner's go-ahead (see "Caching" at the top). The site's own cache code (`cached()`,
Cache API) is gone. Live check right after: a repeat request is a HIT in ~60 ms, against 800–950 ms for a build.
Free plan: no money. But every request now counts toward the 100,000 a day, static files (script, styles, fonts,
icons) included; before, those were free and not counted. Live traffic on 21 Nov was 1 page request in 10 minutes
(`wrangler tail`). The old cache served 3 of 66 live page requests on 20 Nov (5%).
Still to try: caching the home page per country with `Vary` on a country header, if Cloudflare supports that here.
Uncached builds with the code of commit 66b79da, on a throwaway Worker (`tmp/probe-ab.mjs`, 1 round). First request on
a new copy: station 12 ms (got the loading page: the directory was over 1 s), home 7, search 8. Later requests: station
5, 5; home 2, 2; search 4, 5. Before the 21 Nov changes, first requests were station 10–18, home 7–15, search 10–16.
One sample each, so treat them as ±2× noisy.

Cloudflare WAF custom rules on the zone (Free plan, 4 of 5; 1–2 added 18 Nov 2026 with the owner's yes, 3–4 on 20 Nov
when the owner asked to keep only bots that bring visitors: Google, Bing, Apple, DuckDuckGo, ChatGPT search, Claude,
Perplexity, link previews). They run before
the Worker, so whatever they stop costs no Worker requests or CPU. Security → Security rules, or the
`http_request_firewall_custom` entrypoint ruleset. To rebuild them:
1. "Owner dashboard: human check before the Worker runs": Managed Challenge when
   `starts_with(lower(http.request.uri.path), "/dashboard")`.
2. "Block vulnerability scanners and config-file probes": Block when the user agent contains TLM-Audit-Scanner,
   CMS-Security-Auditor, zgrab, sqlmap, nikto or Nuclei, or the lower-cased path ends with .env .php .yml .yaml .toml
   .ini .sql .bak .old .log .cfg .conf .config .asp .aspx .jsp .cgi .csv .zip .gz .tar .rar .pem .key .sh .py .json,
   or contains /.git /.env /.aws /.ssh phpmyadmin, or starts with /wp- /cgi-bin /vendor/ /node_modules.
   (Free plans have no regex in rules, hence the long `or` list.)
3. "AI Crawl Control - Block AI bots by User Agent": made by Cloudflare when crawlers are switched to Block under
   AI Crawl Control → Security (not typed by hand). Switched on: Amazonbot, Bytespider, CCBot, FacebookBot,
   Google-CloudVertexBot, Meta-ExternalAgent, Novellum, PetalBot, ProRataInc, TikTok Spider, Timpibot. Left allowed:
   Googlebot, BingBot, Applebot, DuckAssistBot, ChatGPT-User, OAI-SearchBot, Claude-*, Perplexity-*, archive.org.
   GPTBot is shown as allowed there but asked to stay away in robots.txt (decided 18 Nov).
4. "Block SEO-tool and scraper bots (20 Nov 2026)": Block when `lower(http.user_agent)` contains ahrefs, semrush,
   siteauditbot, mj12bot, dotbot, dataforseo, serpstatbot, blexbot, barkrowler, seokicks, megaindex, linkpadbot,
   zoominfobot, imagesiftbot or awariobot. These made 5–14k requests a day on 18–20 Nov (crawls table, "SEO tools").
   Checked 20 Nov: an AhrefsBot user agent gets 403, Googlebot gets 200.

robots.txt (src/worker/sitemap.ts) also lists all of the above with `Disallow: /`.

## Known limits

- Some stations stream only over plain `http://`, which browsers block on an `https` page. The player tries
  `https://` first; if that fails it says so and offers the stream in a new tab.
- Station names, logos, tags and languages come from the directory and are sometimes wrong or missing; a
  missing logo shows the station's initials.
- The privacy page has no contact address yet: add one before launch.
