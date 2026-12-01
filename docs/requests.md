# Owner requests

Newest first. Status: open / done / waiting (on the owner).

## 2026-12-01 (~16:45 IST) — the Worker on a free .dev address; github.io shows the real site; LinkedIn (Asked: 1×; the .dev Worker: 2×, first 1 Dec evening)

Owner: "havent you made the free dev and web.app domains use this worker? doesnt cloudlfare allow using this free
domain on same archetecture and letting main domain expire? anupamkhosla.github.io/reactMusic still redirects to
liveradio.space -- let it show the actual website then. our code should work as frontendwebapp. [LinkedIn URL for the
footer?] add all main projects working domain with one backup in linkeding. assume liveradio main domain expired for
linkedin"
- The .dev Worker (asked 2×: the first ask said "i assume cloudlfare would allow .dev kinda domains to keep using the
  workers"). Answer: no, the backups made on 1 Dec were the plain build with no Worker (my choice, to avoid Worker
  mails; not what was asked). Cloudflare does allow it: every Worker can answer on its free workers.dev address.
  web.app (Firebase) and github.io can't run a Cloudflare Worker; pages.dev could (Pages Functions), not done.
  Done 1 Dec: `workers_dev: true` (wrangler.jsonc); the same Worker, D1 stats and Workers Cache now answer on
  https://liveradio.anupamkhosla1993.workers.dev, made the main address (canonical links, sitemaps, the "mirror of"
  line on every other copy, src/shared/seo.ts). liveradio.space serves the same pages until 23 Dec, now with canonical
  links to workers.dev, so Google moves to it before the domain lapses. Tested with liveradio.space unresolvable:
  home 48 stations, "jazz" 48 results, station page with play button, 0 requests to liveradio.space. Free (shares the
  one Worker's 100,000 requests a day). Waiting (owner): the name comes from the account's workers.dev subdomain
  `anupamkhosla1993`; renaming it (free, an account setting) would give e.g. liveradio.anupamkhosla.workers.dev.
  Status: done.
- anupamkhosla.github.io/reactMusic: done 1 Dec. The plain build can now sit in a folder (src/shared/base.ts,
  `VITE_BASE=/reactMusic/`), pushed to gh-pages (`npm run deploy:github`, commits 6334b71 and 3282894 there), and the
  custom domain liveradio.space removed from the repo's Pages settings (GitHub API). Tested live with liveradio.space
  unresolvable: home, search, station page, Back, a deep address loaded directly, menu and logo links all stay in
  /reactMusic/. Status: done.
- LinkedIn: done 1 Dec. About's "My products" list now has chessai.site (mirror chessai-site.pages.dev),
  musicsheets.in (musicsheets.vercel.app), crimecases.in (crimecases.pages.dev, was "old address: crimewiki.site") and
  the new line liveradio.web.app (anupamkhosla.github.io/reactMusic); the "#2022 liveradio.space" line now says
  liveradio.web.app. Checked on the saved profile. Status: done.
- The site footer (27 Nov todo, "showcase my name as copyright and my git and linkeding profile"): done 1 Dec,
  "© Anupam Khosla · GitHub · LinkedIn" in the footer's bottom line on every copy (LinkedIn URL from his own GitHub
  profile README: https://www.linkedin.com/in/anupamkhosla/). Status: done.

## 2026-12-01 (~16:30 IST) — keep the Worker; put liveradio.web.app in the repo for visitors; are the .dev addresses working (Asked: 1×, 1 Dec)

Owner, on "retire the liveradio.space Worker now, sending visitors to liveradio.web.app?": "why would you do so. in
our git repo just add the web.app domain for visitors and is dev domain working for liveradio?"
- Why it was offered: only to hand liveradio.space's Google standing to liveradio.web.app with 301s before the domain
  lapses on 23 Dec. Not because of errors: none since 21 Nov (PROJECT_STATE.md "Worker error emails"). Decision
  (owner): no redirect; the Worker keeps serving liveradio.space until 23 Dec. Status: done (nothing to change).
- liveradio.web.app for visitors in the git repo (GitHub AnupamKhosla/reactMusic; its default branch is gh-pages,
  so visitors see the About box, not main's README): About "Website" set to https://liveradio.web.app (it was
  anupamkhosla.github.io/reactMusic, which 301s to liveradio.space), and README.md's first line names
  liveradio.web.app with its backups. Status: done 1 Dec.
- The .dev addresses: the-live-radio.pages.dev and radio-live.pages.dev (and the three web.app ones) tested 1 Dec in a
  headless Chromium with liveradio.space made unresolvable: home (48 stations), the search box ("jazz": 48 results)
  and a station page with its play button all work; 0 requests to liveradio.space, no page errors. Station data
  comes live from Radio Browser in the browser. workers.dev stays off (wrangler.jsonc): the backups run no Worker.
  Status: done.

## 2026-12-01 (evening) — make the backups now, no more Worker emails, why the errors (Asked: 1×, 1 Dec)

Owner: "Addresses: liveradio.space only -- assume this live domain expired and create nice backup domains, i assume
cloudlfare would allow .dev kinda domains to keep using the workers. also make sure no more worker issues come i dont
wanan receive these emails again. [Block ClaudeBot?] dont block, just tell me why erero came fro mthis. liveradio.web.app
on Firebase ... you do it try diff names for project which avoid 4digit code like liveradio45ddff we eend diff combo
attempt of the-live-radio live-radio radio-live balo bla."
- ClaudeBot: not blocked (owner's decision, 1 Dec). Where the errors came from (answered 1 Dec): not ClaudeBot. The
  two CPU-limit mails of 18 and 19 Nov came from OpenAI's GPTBot crawling thousands of station pages while v2 built
  each one fresh at 15–45 ms of CPU against the 10 ms limit (18 Nov entry below, README top). Fixed by v3 (0.04–3 ms
  a page) and Workers Cache (21 Nov). ClaudeBot's ~50.7k requests in the week to 30 Nov had 0 errors.
- Done 1 Dec: five backup addresses with the plain build, no Worker on any of them (README "Backup addresses"):
  liveradio.web.app (main backup), live-radio.web.app, the-live-radio.web.app, the-live-radio.pages.dev,
  radio-live.pages.dev. Firebase project ids `liveradio` and `live-radio` were taken by others; `the-live-radio` was
  free, and in it the sites `liveradio` and `live-radio` were free. radio-live/radiolive.web.app are reserved by
  others; liveradio/live-radio/radiolive.pages.dev are taken. A `.dev` domain of our own costs money (a registration);
  `pages.dev` and `web.app` are free. `npm run deploy:backups` updates all five. Checked from outside and in Chrome:
  pages build, 48 stations on /country/india, mirror line shows, no stats calls.
- No more Worker emails: the backups can't send any (no Worker). liveradio.space's Worker has had 0 errors since
  21 Nov; it stops getting traffic when the domain lapses on 23 Dec. To make the mails impossible before that:
  waiting (owner): retire the Worker now (301 liveradio.space to liveradio.web.app with a free Cloudflare redirect
  rule, or serve the plain build there), or a Gmail filter on the CPU-limit mail.
- Status: done except the Worker-retirement choice (waiting, owner).

## 2026-12-01 (afternoon) — backup addresses, no Worker emails, working without Cloudflare (Asked: 1×, 1 Dec)

Owner: "check my cloudflare propelry i dont want any more emails from cloudflare especially for worker, if possible
stop only those emails, i would like to keep receiving other emails. our liveradio domain is gonna expire so see if we
have cloudflare domain for it. we need as many back up domains as possibl;e. ... basically tell me all current live
backup domains and then we decide to create new oines if needed, e.g. if cloudflare workers or cloudflare is delted
does my liveradi backup doamin works without workers?"
- Worker emails (checked 1 Dec): Cloudflare has no switch for them. The account's Notifications page has no
  notifications set up, and the profile's Notifications page has only Marketing (Blog, Education, Events, Product
  News) and Domain Analytics. The CPU mail says it goes "to account members when a plan limit is reached". Ways to
  stop only them: a Gmail filter on that sender and subject (waiting for the owner's yes, it is a standing rule),
  and/or keeping the Worker under the limits (block ClaudeBot, above) or retiring the Worker (27 Nov plan).
- Domain: liveradio.space expires 23 Dec 2026 (registry whois, 1 Dec; GoDaddy, DNS on Cloudflare). No Cloudflare
  address serves the site today: workers.dev is off (on purpose, wrangler.jsonc) and there is no Pages project.
  Free pages.dev names: liveradio and live-radio are taken (403); liveradio-app, liveradioapp, liveradiospace,
  liveradio-space, liveradios, liveradio-fm, onliveradio have no DNS, so they look free (1 Dec).
- Backups live today: none that stands alone. anupamkhosla.github.io/reactMusic 301s to liveradio.space because the
  repo's GitHub Pages has the custom domain liveradio.space (gh api .../pages: cname liveradio.space, gh-pages branch
  last built 23 Dec 2025, the old v1 site). liveradio.web.app and live-radio.web.app answer 404 (not created).
- Without Workers or Cloudflare: liveradio.space and everything on it stop. The no-Worker build (`npm run
  build:static`, README "Plain hosting without a Worker") runs entirely in the browser against the free Radio Browser
  directory, so a copy of it on GitHub Pages, Firebase, Vercel or Netlify keeps working with Cloudflare gone. It
  loses the visit counter and the dashboard, and crawlers that don't run JavaScript see an empty page.
- waiting (owner): which backups to create. Status: answered 1 Dec, decisions open.

## 2026-12-01 — "our workers have been failing" (Asked: 1×, 1 Dec)

Owner: "read my emails mainly about cloudflare our workers have been failing".
- Checked 1 Dec ~14:00 IST (Gmail, the Worker's Metrics, Security analytics, AI Crawl Control; README "1 Dec 2026"):
  the only failure mails are the two "Workers CPU limit exceeded" of 18 and 19 Nov, both about the old versions
  before 57e85fef. None since. The live version 29a16812 (deployed 21 Nov) has 0 errors in 30 days.
- New: ClaudeBot (Anthropic's training crawler, 216.73.216.134) made ~50.7k of the last 7 days' requests, peaking
  on 30 Nov (~42k in six hours), all answered without errors. It isn't in robots.txt's blocked list. A day over
  100,000 Worker requests would make the free plan refuse every visitor until midnight UTC.
- waiting (owner's go): add ClaudeBot to the robots.txt block list (Claude-SearchBot and Claude-User stay allowed, as
  OAI-SearchBot/ChatGPT-User do) and to Cloudflare custom rule 3, then `npm run deploy`. Moot once the site moves to
  the plain browser app (decided 27 Nov, below).

## 2026-11-18 (night IST) — a static site, not pages built on every visit

Owner, after the Workers CPU email (GPTBot crawling thousands of station pages, each rendered fresh by the Worker):
"all the website should have been static front end react code, for ssr and seo we could have had prerendered all
possible pages locally in our mac and create a build or something. soon google gonna crawl our pages too."
- open (plan waiting for the owner's OK): pages are built ahead of time into plain files that Cloudflare serves
  without running the Worker (free, unlimited); the Worker only keeps the visit counter and the dashboard. Free
  plan limit: 20,000 files per deploy, so the main pages plus the ~15,000 most-listened stations as files; the rest
  of the station pages are built in the visitor's browser from one shared file. A rebuild refreshes the data.
  Plan approved 18 Nov (`~/.claude/plans/synthetic-sprouting-gadget.md`); adjustments found while reading React
  Router 8: page 2+ and `?sort=` can't be files (the query string isn't part of a file name), so only page 1 of each
  list is prerendered; addresses that aren't files get the empty shell from a tiny Worker step (~0.3 ms), because
  Cloudflare's own SPA fallback would serve the home page's HTML. Owner then: "see if you can make worker more
  efficient e.g. by changing backend programming lang to rust golang etc. or before implementing wait for me to come
  back" → waiting for the owner; nothing built yet.
- open (owner, later 18 Nov; replaces the 19k-files idea, waiting for the owner's go): drop React for light code.
  A direct page load: the Worker gets the radio API data and fills plain JS templates into the finished HTML (for
  Google and first visits). Clicks inside the site: the browser fetches the radio API itself (no Worker), waits for
  the data, then changes the address and draws the page; no skeleton-first, no address change before the data
  ("don't do that"). Owner: "the navigation should be happening in web app not like a php page load". The CPU of
  the template version must be measured on the Mac before any claim. Proper error handling everywhere in the code.
- bug (owner, 18 Nov): in the top menu, hovering the current (active) tab makes it invisible.
- note (owner, 18 Nov): the radio API answers in ~50–300 ms; direct loads like /country/finland feel instant.
- done: the project moved out of `chess-ai/tmp/` to its own folder, `~/Desktop/Projects/liveradio`.
- done (live 18 Nov): username + password on /dashboard; WAF rules (dashboard human check, scanner/probe block);
  GPTBot and `?sort=` copies out of robots.txt; login cookie fix.

## 2026-11-17 (after go-live) — for later, not bugs

Owner: "not a bug no light theme and the design is typical opus styling not original. we will fix these later just
note em".

- open: no light theme. The site only follows the device's light/dark setting, so on a dark-mode device there is
  no way to see or choose the light look. Give the visitor a light theme they can pick.
- open: the design reads as typical AI-model ("Opus") styling, not original. LiveRadio needs its own original
  look, not the generic one this build has.

## 2026-11-17 (after the first v2 look)

- done (submitted in Search Console 17 Nov, status Success; indexing requested for /, /countries, /genres,
  /languages, /top): give Google a lightweight sitemap of the main pages
  first, so a new site with thousands of look-alike station pages isn't taken for spam; get the main pages indexed
  first, then grow the sitemap in steps. `/sitemap.xml` now lists only `main.xml` (56 addresses); stages in the
  README, "Sitemap stages".

- done: dashboard moved from `/stats` to `/dashboard`.
- waiting: the dashboard password. Owner asked for one command for it: `npm run set-password` (a hidden Mac
  dialog, asks twice; README, "Going live"). Until it is run, `/dashboard` stays locked.
- done: the home page dial can be grabbed and dragged with the mouse, swiped, clicked, or turned with the arrow
  buttons and keys. The country under the needle is tuned and its stations show below on the same page; the address
  becomes `/?country=<slug>` (Back and shared links work). It opens on the visitor's own country.
- done: the dial and the "On air now · stations · countries" line meet WCAG 2.2 contrast, measured by
  `scripts/contrast.mjs` (dial text 8.6–16:1, top line 9.9:1).
- done: every station card opens its station page (the whole card is the link; Cmd/Ctrl/middle click opens a new tab).
- done: loading skeletons for pages, lists, the dial's stations and logos (still with reduced motion).
- done: publish live on Cloudflare's free plan. Worker deployed, D1 database live, liveradio.space added as a
  Free-plan zone with its DNS records, Always Use HTTPS on, Worker routes on liveradio.space and www, and (owner:
  "you do it") the GoDaddy nameservers switched to `damon.ns.cloudflare.com` and `paige.ns.cloudflare.com`
  (signed in with the owner's Google account; DNSSEC was off). Left: turn off the old GitHub Pages and submit the
  sitemap once the zone is active.

## Decided 2026-11-27 (owner): free addresses only, several backups, a plain browser app
- Owner: "for both we will have firebase urls or vercel etc multipl backups and liveradio too./ note these final
  decisions"; earlier the same day: "our code should work in normal browser as werb app instead of ssr worker for
  cloudflare ... we just need one url good looking and host the website there and forget, it should just showcase my
  name as copyright and my git and linkeding profile. try combos of live.radio.app or something that only has "live"
  and "radio"".
- todo: liveradio on free addresses only (liveradio.space lapses 24 Dec 2026, not renewed), built with
  `npm run build:static`, with one main address and the others as backups pointing Google at it.
- Names checked 27 Nov: free liveradio.web.app and live-radio.web.app (Firebase's own check), liveradio.github.io
  (needs a free GitHub organisation "liveradio"). Taken: liveradio/radiolive/live-radio/radio-live .vercel.app,
  liveradio/live-radio/radiolive .pages.dev, liveradio.netlify.app, radiolive.web.app. liveradio.vercel.app is not the
  owner's (not in his Vercel account). The owner creates the Firebase projects and the GitHub organisation himself.
- Footer "© Anupam Khosla" with links to github.com/AnupamKhosla and his LinkedIn: done 1 Dec 2026 (top entry).
- The repo (AnupamKhosla/reactMusic) is public.
- Mirror banner (owner, 2026-11-27, Asked: 1×): "if someone visit those backup stes, we have a header on the stite top menu
  saying this is a mirror server for <oriigndomainhere>". Every backup address shows a line at the top of the site
  menu saying it is a mirror of the main address, with a link to it; the main address shows no banner. Status: done
  1 Dec: the line "This is a mirror of liveradio.web.app." (link to the same page there) on every address other than
  the main one; the main address is set at build time (`VITE_SITE_URL`, src/shared/seo.ts; src/client/main.ts).
  Since 1 Dec evening the main address is the Worker's liveradio.anupamkhosla1993.workers.dev (top entry), so the line
  names that one, on liveradio.space too.
- 1 Dec: the owner told this session to create the Firebase project itself ("you do it"); done as `the-live-radio`.
