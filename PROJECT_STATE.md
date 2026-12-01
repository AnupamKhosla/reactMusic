# LiveRadio: how things stand (started 1 Dec 2026)

Short facts with dates; the detail is in README.md and docs/requests.md (the owner's asks).

## What runs where
- **The Worker** `liveradio` (Cloudflare free plan: 100,000 requests a day, 10 ms CPU a request; README "Free-plan
  limits") answers on **https://liveradio.anupamkhosla1993.workers.dev, the main address since 1 Dec 2026**
  (canonical links, sitemaps; owner: "doesnt cloudlfare allow using this free domain on same archetecture and letting
  main domain expire?"), and on liveradio.space (and www, routes in wrangler.jsonc) until that lapses. Same pages on
  both. Workers Cache in front since 21 Nov. Visit stats in Cloudflare D1 (`liveradio`), read on /dashboard (on either
  address). Deploy: `npm run deploy`. The workers.dev name comes from the account's subdomain (`anupamkhosla1993`).
- **Domain:** liveradio.space, registered at GoDaddy, DNS on Cloudflare, **expires 23 Dec 2026**. The owner decided
  on 27 Nov not to renew it and to move to the plain browser app on free addresses (docs/requests.md).
- **Backup addresses (1 Dec 2026), the plain build, no Worker:** liveradio.web.app (main backup; its canonical links
  and "mirror of" line name the workers.dev address),
  live-radio.web.app, the-live-radio.web.app (Firebase project `the-live-radio`, Spark plan, no billing: 10 GB
  stored, 360 MB a day served), the-live-radio.pages.dev, radio-live.pages.dev (Cloudflare Pages, static files).
  Update with `npm run deploy:backups` (scripts/deploy-backups.py). No visit counting there.
- **GitHub Pages copy (1 Dec 2026):** https://anupamkhosla.github.io/reactMusic/ shows the current site, the plain
  build made for the /reactMusic/ folder (src/shared/base.ts), from the gh-pages branch (legacy branch build). The
  custom domain liveradio.space was removed from it the same day (owner: "let it show the actual website then"); before,
  it 301'd to liveradio.space. Update with `npm run deploy:github` (scripts/deploy-github-pages.py, one new commit on
  gh-pages; the old v1 builds stay in its history).
- **GitHub repo** AnupamKhosla/reactMusic (this repo's origin; default branch gh-pages, the built site with a short
  README pointing to main): its About
  "Website" is https://liveradio.web.app since 1 Dec 2026 (owner: "in our git repo just add the web.app domain for
  visitors"). The owner decided the same day to keep liveradio.space's Worker as it is until 23 Dec (no redirect).
- **Station data:** the free Radio Browser directory, asked by the Worker (direct visits) or the browser (clicks
  inside the site, and every page on the backups). Streams play straight from each station's server.

## Worker error emails
- The only ones were the "Workers CPU limit exceeded" mails of 18 and 19 Nov (GPTBot crawling station pages on v2).
  None since v3 and Workers Cache (21 Nov); ClaudeBot's ~50.7k requests in the week to 30 Nov had 0 errors (1 Dec
  check, README). Cloudflare has no switch for these mails.

## Temporary
- liveradio.space and its Worker until 23 Dec 2026.
