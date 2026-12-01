// The LiveRadio Worker. It runs only for requests that are not a file (scripts, styles, images and the manifest are
// static files Cloudflare serves for free without it). For a page it asks the directory for the data and joins the
// page's template strings into finished HTML: well under a millisecond of CPU, then cached at the edge, so most
// visits cost no work at all. No framework.
import manifest from "../../dist/client/.vite/manifest.json";
import { type Assets, documentHtml } from "../shared/layout.ts";
import { initials } from "../shared/names.ts";
import savedLists from "../../data/lists.json";
import { configureDirectory, DirectoryUnavailable, preloadLists, type RawLists } from "../shared/radio.ts";
import { errorPage, resolve, type Resolved } from "../shared/router.ts";
import { NO_STORE } from "../shared/seo.ts";
import { pageSkeleton } from "../shared/ui.ts";
import { crawlerName, recordBatch, recordCrawl } from "./analytics.ts";
import { dashboard } from "./dashboard.ts";
import { robotsTxt, sitemapFile, sitemapXml } from "./sitemap.ts";

// The directory asks API users to name their app; Cloudflare keeps its answers a while, shared by every visitor.
configureDirectory({
  extras: (cacheTtl) => ({ headers: { "User-Agent": "LiveRadio/3 (+https://liveradio.anupamkhosla1993.workers.dev)" }, cf: { cacheTtl, cacheEverything: true } }) as RequestInit,
});
// The country, language and genre lists as saved at deploy time (scripts/fetch-lists.ts), fully worked out here at
// start-up, which isn't billed to requests. Pages then never fetch or process the lists.
preloadLists(savedLists as unknown as RawLists);
// Two built-in features cost a lot the first time a copy uses them and little after: A-to-Z sorting in English
// (the /countries, /genres and /languages pages; ~0.8 ms to prepare on the Mac after the country names above) and
// the Unicode letter pattern for a station without a logo whose name isn't plain English (~0.3 ms). Both are
// prepared here, at start-up (tmp/fn-bench.mts, 21 Nov 2026).
"a".localeCompare("b", "en");
initials("é");

// ---- The browser script and stylesheet the build made (their names carry a content hash) -----------------------

type ManifestEntry = { file: string; css?: string[]; assets?: string[]; isEntry?: boolean };
const entry = Object.values(manifest as Record<string, ManifestEntry>).find((e) => e.isEntry);
if (!entry) throw new Error("dist/client/.vite/manifest.json has no entry: run `npm run build` first");
const ASSETS: Assets = {
  js: `/${entry.file}`,
  css: (entry.css ?? []).map((f) => `/${f}`),
  // The two text fonts every page uses at once (Latin); the others load when needed.
  fonts: (entry.assets ?? []).filter((f) => /(instrument-sans|fraunces)-latin-wght-normal.*\.woff2$/.test(f)).map((f) => `/${f}`),
};

// ---- Requests that never get a page -------------------------------------------------------------------------

// Scanners probing for config files, backups and admin pages (18 Nov 2026: one sent ~4,300 a day). None of these
// exist here, so they get a plain 404 at once.
const PROBE =
  /(^|\/)\.(?!well-known\/)|\.(php\d?|env|ini|ya?ml|toml|sql|bak|old|orig|swp|log|cfg|conf|config|aspx?|jsp|cgi|csv|zip|gz|tgz|tar|rar|7z|json|map|sh|py|rb|pem|key)$|^\/(wp-|wordpress|phpmyadmin|cgi-bin|vendor|node_modules)/i;
// Scanner names seen in the logs; they never get a page.
const SCANNERS = /TLM-Audit-Scanner|CMS-Security-Auditor|zgrab|masscan|nuclei|sqlmap|nikto|Nmap/i;

function plain(status: number, text = status === 404 ? "Not found" : "Forbidden", cache = "public, max-age=86400"): Response {
  return new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": cache, "X-Robots-Tag": "noindex" } });
}

// ---- Caching ------------------------------------------------------------------------------------------------

// Cloudflare's cache sits in front of this Worker (Workers Cache, "cache" in wrangler.jsonc): a cached page is
// answered without running the Worker at all, from the visitor's data centre or a shared upper tier, so one build
// serves every country. Each deploy starts with fresh pages (the version is part of the cache key). The key is the
// path and query only (not the host, the visitor's country or user agent): anything that depends on those says
// no-store or private.
// Pages state their caching as one Cache-Control string (seo.ts: browsers 60 s, then the edge's s-maxage and
// stale-while-revalidate). Workers Cache ignores stale-while-revalidate next to s-maxage, so the edge's part goes in
// Cloudflare-CDN-Cache-Control, which Cloudflare reads and removes before the browser sees it. Without s-maxage the
// edge also keeps serving the old copy when a rebuild fails (the directory down).
const cacheHeaderSets = new Map<string, Record<string, string>>();
function cacheHeaders(control: string): Record<string, string> {
  let headers = cacheHeaderSets.get(control);
  if (!headers) {
    const edge = /\bs-maxage=(\d+)/.exec(control)?.[1];
    const stale = /\bstale-while-revalidate=(\d+)/.exec(control)?.[1];
    headers = edge
      ? {
          "Cache-Control": control.replace(/,\s*(s-maxage|stale-while-revalidate)=\d+/g, ""),
          "Cloudflare-CDN-Cache-Control": `max-age=${edge}${stale ? `, stale-while-revalidate=${stale}` : ""}`,
        }
      : { "Cache-Control": control };
    cacheHeaderSets.set(control, headers);
  }
  return headers;
}

/** Builds a response; with a fallback, sends that instead if building takes too long. */
async function inTime(
  ctx: ExecutionContext,
  make: () => Promise<Response>,
  fallback: { afterMs: number; response: () => Response } | undefined,
): Promise<Response> {
  if (!fallback) return make();
  const building = make();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => (timer = setTimeout(() => done(null), fallback.afterMs)));
  const ready = await Promise.race([building, late]);
  if (timer !== undefined) clearTimeout(timer);
  if (ready) return ready;
  // The directory calls still finish, so their answers land in Cloudflare's cache (cacheTtl above) and the next
  // visitor's page builds in time and is kept at the edge.
  ctx.waitUntil(building.then(() => undefined).catch(() => {}));
  return fallback.response();
}

/** How long a visitor's page may wait for the directory before the browser takes over (owner, 21 Nov 2026). */
const SHELL_AFTER_MS = 1000;
const SKELETON = pageSkeleton(); // built at start-up

/** The site's frame with a loading skeleton; the browser script builds the page itself (src/client/nav.ts). */
function shellResponse(url: URL): Response {
  const body = documentHtml({
    seo: { title: "LiveRadio: live radio from every country", path: url.pathname, brand: false },
    body: SKELETON,
    pathname: url.pathname,
    assets: ASSETS,
    state: { rendered: "shell", stations: [] },
  });
  return htmlResponse(body, 200, NO_STORE, { "X-Page-Shell": "1" });
}

// ---- Pages ---------------------------------------------------------------------------------------------

function htmlResponse(body: string, status: number, cache: string, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...cacheHeaders(cache),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      ...extra,
    },
  });
}

/** With `forVisitor` (the page depends on the visitor's country) the page carries that country and isn't kept at the edge. */
function pageResponse(resolved: Extract<Resolved, { type: "page" }>, url: URL, country: string, forVisitor = false): Response {
  const body = documentHtml({
    seo: resolved.seo,
    body: resolved.body,
    pathname: url.pathname,
    assets: ASSETS,
    state: { rendered: "server", builtAt: Date.now(), stations: resolved.stations, cc: (forVisitor && country) || undefined, track: resolved.track, error: resolved.error },
  });
  const extra: Record<string, string> = {};
  if (resolved.seo.noindex) extra["X-Robots-Tag"] = "noindex";
  if (resolved.error === "unavailable") extra["Retry-After"] = "60";
  return htmlResponse(body, resolved.status, resolved.error ? NO_STORE : forVisitor ? VISITOR_CACHE : resolved.cache, extra);
}

/** For the home page tuned to the visitor's own country: the browser may keep it a minute, the edge never. */
const VISITOR_CACHE = "private, max-age=60";

async function page(request: Request, url: URL): Promise<Response> {
  const country = String(request.cf?.country ?? "");
  const resolved = await resolve(url, country);
  if (resolved.type === "redirect") {
    return new Response(null, { status: resolved.status, headers: { Location: resolved.to, ...cacheHeaders("public, max-age=3600, s-maxage=86400") } });
  }
  // The edge keeps one copy per address, for everyone. The home page without ?country= opens on the visitor's own
  // country, so it is made for this visitor alone, and only it tells the browser that country (the dial uses it
  // later; on other pages the browser remembers it or guesses from its language, src/client/main.ts).
  const forVisitor = url.pathname === "/" && !url.searchParams.get("country");
  return pageResponse(resolved, url, country, forVisitor);
}

async function dashboardResponse(request: Request, url: URL, env: Env): Promise<Response> {
  const result = await dashboard(request, env.DB);
  const noStore = "private, no-store";
  if (result.type === "redirect") {
    result.headers.set("Cache-Control", noStore);
    return new Response(null, { status: 303, headers: result.headers });
  }
  const body = documentHtml({
    seo: { title: "Visitors", path: "/dashboard", noindex: true },
    body: result.body,
    pathname: url.pathname,
    assets: ASSETS,
    state: { rendered: "server", stations: [], error: "dashboard" },
  });
  return htmlResponse(body, result.status, noStore, { "X-Robots-Tag": "noindex, nofollow" });
}

// ---- The visit counter (src/client/analytics.ts sends the events) -----------------------------------------

const MAX_BODY = 16_000;

async function collect(request: Request, env: Env): Promise<Response> {
  const noStore = { "Cache-Control": "no-store" };
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  // Only pages of this site may send events.
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return new Response(null, { status: 403, headers: noStore });
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return new Response(null, { status: 413, headers: noStore });
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return new Response(null, { status: 413, headers: noStore });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers: noStore });
  }
  if (!body || typeof body !== "object") return new Response(null, { status: 400, headers: noStore });
  try {
    const result = await recordBatch(env.DB, request, body as Parameters<typeof recordBatch>[2]);
    return new Response(null, { status: result.ok ? 204 : 400, headers: noStore });
  } catch (error) {
    console.error("collect failed", String(error));
    return new Response(null, { status: 500, headers: noStore });
  }
}

// ---- Routing -------------------------------------------------------------------------------------------

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);

  if (url.hostname.startsWith("www.")) {
    url.hostname = url.hostname.slice(4);
    // Never kept at the edge: its cache key has no host, so a kept redirect would also answer liveradio.space (a loop).
    return new Response(null, { status: 301, headers: { Location: url.toString(), "Cache-Control": NO_STORE } });
  }

  // Answers that depend on the user agent are never kept at the edge (its key is the address alone): a kept 403 would
  // turn every visitor away from that page.
  const ua = request.headers.get("User-Agent") || "";
  if (SCANNERS.test(ua)) return plain(403, "Forbidden", NO_STORE);
  if (PROBE.test(url.pathname)) return plain(404);

  if (url.pathname === "/api/collect") return collect(request, env);
  if (url.pathname.startsWith("/api/")) return plain(404, "Not found", NO_STORE);

  const bot = crawlerName(ua);
  if (url.pathname === "/dashboard" || url.pathname.startsWith("/dashboard/")) {
    // The visitor dashboard is for the owner only: crawlers, scripts without a browser name and anything else that
    // calls itself a bot are told it doesn't exist (robots.txt doesn't name it, so it isn't advertised either).
    if (bot || !/^Mozilla\//.test(ua)) return plain(404, "Not found", NO_STORE);
    return dashboardResponse(request, url, env);
  }

  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });

  if (url.pathname === "/robots.txt") return robotsTxt();
  if (url.pathname === "/sitemap.xml") return sitemapXml();
  if (url.pathname.startsWith("/sitemaps/")) {
    try {
      return (await sitemapFile(url.pathname.slice("/sitemaps/".length))) ?? plain(404, "Not found", NO_STORE);
    } catch (error) {
      if (error instanceof DirectoryUnavailable) return plain(503, "The station directory is not answering", NO_STORE);
      throw error;
    }
  }

  // Counted only when the Worker runs: a crawler served from the edge cache isn't counted.
  if (bot) ctx.waitUntil(recordCrawl(env.DB, bot).catch(() => {}));
  // Crawlers wait for the finished page (they read it for search results); visitors get the shell after 1 s.
  return inTime(ctx, () => page(request, url), bot ? undefined : { afterMs: SHELL_AFTER_MS, response: () => shellResponse(url) });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (error) {
      // Nothing above should throw; if something does, the visitor still gets the site's own error page.
      console.error("request failed", request.url, error);
      const url = new URL(request.url);
      const failed = errorPage("error", url.pathname + url.search) as Extract<Resolved, { type: "page" }>;
      return pageResponse(failed, url, "");
    }
  },
} satisfies ExportedHandler<Env>;
