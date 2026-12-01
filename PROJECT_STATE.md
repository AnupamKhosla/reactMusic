# LiveRadio: how things stand (started 1 Dec 2026)

Short facts with dates; the detail is in README.md and docs/requests.md (the owner's asks).

## What runs where
- **liveradio.space** (and www): the Cloudflare Worker `liveradio` on the free plan (100,000 requests a day, 10 ms CPU
  a request; README "Free-plan limits"), routes in wrangler.jsonc, workers.dev off. Workers Cache in front since
  21 Nov. Visit stats in Cloudflare D1 (`liveradio`), read on /dashboard. Deploy: `npm run deploy`.
- **Domain:** liveradio.space, registered at GoDaddy, DNS on Cloudflare, **expires 23 Dec 2026**. The owner decided
  on 27 Nov not to renew it and to move to the plain browser app on free addresses (docs/requests.md).
- **Backup addresses (1 Dec 2026), the plain build, no Worker:** liveradio.web.app (main backup, canonical),
  live-radio.web.app, the-live-radio.web.app (Firebase project `the-live-radio`, Spark plan, no billing: 10 GB
  stored, 360 MB a day served), the-live-radio.pages.dev, radio-live.pages.dev (Cloudflare Pages, static files).
  Update with `npm run deploy:backups` (scripts/deploy-backups.py). No visit counting there.
- **Old mirror:** anupamkhosla.github.io/reactMusic (GitHub Pages of the old v1 repo) 301s to liveradio.space,
  because that Pages site has the custom domain liveradio.space (checked 1 Dec). It will point at a dead domain
  after 23 Dec unless the custom domain is removed there.
- **GitHub repo** AnupamKhosla/reactMusic (this repo's origin; default branch gh-pages, the old v1 build): its About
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
