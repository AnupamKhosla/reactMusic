// The station directory (the free, community-run Radio Browser database). The same code runs in the Worker (for
// direct page loads) and in the browser (for pages opened inside the site): the directory allows browsers to call
// it from any site. Its mirrors come and go (fi1 vanished in 2026), so the list of mirrors is discovered.

import { countryName, nameSlug, slugify, titleCase } from "./names.ts";
import type { Country, Genre, Language, Station } from "./types.ts";

/** Mirrors known to work (20 Nov 2026). They are tried first; the directory's server list is looked up only when
 *  both fail, which saves a call on every new Worker copy and every browser tab. */
const KNOWN_MIRRORS = ["de1.api.radio-browser.info", "de2.api.radio-browser.info"];
/** How long one mirror may take to answer, and the most one call may take in all (mirrors plus the server list)
 *  before the page shows "try again". Visitors never wait longer than this for the directory. */
const MIRROR_TIMEOUT_MS = 2500;
const CALL_DEADLINE_MS = 8000;

// Where the code runs decides the extra fetch options: the Worker names itself and uses Cloudflare's cache;
// browsers can't set a User-Agent without an extra round trip, and have their own HTTP cache.
type FetchExtras = (cacheTtl: number) => RequestInit;
let extras: FetchExtras = () => ({});

export function configureDirectory(options: { extras: FetchExtras }) {
  extras = options.extras;
}

let known: string[] | null = null;
let discovered: string[] | null = null;
let discoveredAt = 0;
let preferred: string | null = null;

// Spread the load across mirrors, as the directory asks.
function shuffled(list: string[]): string[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Shuffled on first use: random numbers aren't available while a Worker copy starts.
function knownMirrors(): string[] {
  return (known ??= shuffled(KNOWN_MIRRORS));
}

/** The directory's own list of mirrors, minus the known ones; looked up only after the known ones failed. */
async function otherMirrors(timeoutMs: number): Promise<string[]> {
  if (discovered && Date.now() - discoveredAt < 6 * 3600_000) return discovered;
  try {
    const res = await fetch("https://all.api.radio-browser.info/json/servers", {
      ...extras(21600),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const list = (await res.json()) as { name: string }[];
    const names = list.map((s) => s.name).filter((n) => /^[a-z0-9.-]+$/i.test(n) && !KNOWN_MIRRORS.includes(n));
    discovered = shuffled([...new Set(names)]);
    discoveredAt = Date.now();
    return discovered;
  } catch {
    return [];
  }
}

/** The mirror to tell about a listen (each listener's own click counts in the directory's rankings). */
export async function browserMirror(): Promise<string> {
  return preferred ?? knownMirrors()[0];
}

// A small memory cache (per Worker instance, or per browser tab) for the lists every page needs. Requests already
// on the way are shared too, so two parts of a page asking for the countries make one call.
const memory = new Map<string, { at: number; ttl: number; value: Promise<unknown> }>();
function remember<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < hit.ttl * 1000) return hit.value as Promise<T>;
  const value = load();
  if (memory.size > 200) memory.delete(memory.keys().next().value as string);
  memory.set(key, { at: Date.now(), ttl: ttlSeconds, value });
  // A failed call is forgotten at once, so the next page asks again.
  value.catch(() => {
    if (memory.get(key)?.value === value) memory.delete(key);
  });
  return value;
}

/** The directory did not answer (every mirror tried failed or timed out). Pages show "try again" for it. */
export class DirectoryUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DirectoryUnavailable";
  }
}

async function api<T>(path: string, cacheTtl = 900): Promise<T> {
  const deadline = Date.now() + CALL_DEADLINE_MS;
  const tried = new Set<string>();
  let lastError: unknown;
  const tryHosts = async (hosts: string[]): Promise<{ body: T } | null> => {
    for (const host of hosts) {
      const left = deadline - Date.now();
      if (left < 300) return null;
      if (tried.has(host)) continue;
      tried.add(host);
      try {
        const res = await fetch(`https://${host}${path}`, {
          ...extras(cacheTtl),
          signal: AbortSignal.timeout(Math.min(MIRROR_TIMEOUT_MS, left)),
        });
        if (!res.ok) throw new Error(`${host} answered ${res.status}`);
        const body = (await res.json()) as T;
        preferred = host;
        return { body };
      } catch (error) {
        lastError = error;
        if (preferred === host) preferred = null;
      }
    }
    return null;
  };
  const first = await tryHosts(preferred ? [preferred, ...knownMirrors()] : knownMirrors());
  if (first) return first.body;
  const left = deadline - Date.now();
  if (left >= 600) {
    const more = await tryHosts(await otherMirrors(Math.min(1500, left - 300)));
    if (more) return more.body;
  }
  throw new DirectoryUnavailable(String(lastError ?? "no mirror answered"));
}

type RawStation = {
  stationuuid: string;
  name: string;
  url: string;
  url_resolved: string;
  homepage: string;
  favicon: string;
  tags: string;
  country: string;
  countrycode: string;
  state: string;
  language: string;
  codec: string;
  bitrate: number;
  hls: number;
  votes: number;
  clickcount: number;
  clicktrend: number;
  lastcheckok: number;
  lastcheckoktime_iso8601?: string;
  lastchangetime_iso8601?: string;
  geo_lat: number | null;
  geo_long: number | null;
};

function cleanName(name: string): string {
  return (name || "").replace(/\s+/g, " ").trim().slice(0, 120) || "Unnamed station";
}

export function toStation(raw: RawStation): Station {
  const stream = (raw.url_resolved || raw.url || "").trim();
  const tags = [
    ...new Set(
      (raw.tags || "")
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && t.length <= 40),
    ),
  ].slice(0, 8);
  const languages = [
    ...new Set(
      (raw.language || "")
        .split(",")
        .map((l) => l.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 4);
  const cc = (raw.countrycode || "").toUpperCase();
  return {
    id: raw.stationuuid,
    name: cleanName(raw.name),
    stream,
    hls: raw.hls === 1 || /\.m3u8(\?|$)/i.test(stream),
    homepage: /^https?:\/\//i.test(raw.homepage || "") ? raw.homepage.trim() : "",
    favicon: /^https?:\/\//i.test(raw.favicon || "") ? raw.favicon.trim().replace(/^http:\/\//i, "https://") : "",
    tags,
    countrycode: cc,
    country: cc ? countryName(cc, raw.country) : titleCase(raw.country || ""),
    state: (raw.state || "").trim(),
    languages,
    codec: (raw.codec || "").toUpperCase() === "UNKNOWN" ? "" : (raw.codec || "").toUpperCase(),
    bitrate: raw.bitrate || 0,
    votes: raw.votes || 0,
    clicks: raw.clickcount || 0,
    trend: raw.clicktrend || 0,
    ok: raw.lastcheckok === 1,
    lastOk: raw.lastcheckoktime_iso8601 || "",
    updated: raw.lastchangetime_iso8601 || "",
    geo: raw.geo_lat != null && raw.geo_long != null ? [raw.geo_lat, raw.geo_long] : null,
  };
}

export type Order = "clickcount" | "votes" | "clicktrend" | "name" | "bitrate" | "lastcheckok";

export type StationQuery = {
  name?: string;
  countrycode?: string;
  language?: string;
  tag?: string;
  order?: Order;
  limit?: number;
  offset?: number;
};

export async function searchStations(q: StationQuery, cacheTtl = 900): Promise<Station[]> {
  const p = new URLSearchParams();
  if (q.name) p.set("name", q.name);
  if (q.countrycode) p.set("countrycode", q.countrycode.toUpperCase());
  if (q.language) {
    p.set("language", q.language);
    p.set("languageExact", "true");
  }
  if (q.tag) {
    p.set("tag", q.tag);
    p.set("tagExact", "true");
  }
  const order = q.order ?? "clickcount";
  p.set("order", order);
  p.set("reverse", order === "name" ? "false" : "true");
  p.set("hidebroken", "true");
  p.set("limit", String(Math.min(q.limit ?? 48, 500)));
  p.set("offset", String(Math.max(q.offset ?? 0, 0)));
  const key = `search?${p}`;
  return remember(key, Math.min(cacheTtl, 600), async () => {
    const raw = await api<RawStation[]>(`/json/stations/search?${p}`, cacheTtl);
    return dedupe(raw.map(toStation).filter((s) => s.stream));
  });
}

/** The directory often lists the same stream several times; keep the most popular copy. */
function dedupe(stations: Station[]): Station[] {
  const seen = new Set<string>();
  return stations.filter((s) => {
    const key = `${s.name.toLowerCase()}|${s.stream.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function stationById(id: string): Promise<Station | null> {
  return remember(`station:${id}`, 600, async () => {
    const raw = await api<RawStation[]>(`/json/stations/byuuid/${encodeURIComponent(id)}`, 900);
    return raw[0] ? toStation(raw[0]) : null;
  });
}

export async function stationsByIds(ids: string[]): Promise<Station[]> {
  if (ids.length === 0) return [];
  const raw = await api<RawStation[]>(`/json/stations/byuuid?uuids=${ids.map(encodeURIComponent).join(",")}`, 900);
  return raw.map(toStation);
}

export const SITEMAP_STATIONS_PER_FILE = 500;
export const SITEMAP_STATION_FILES = 10;

/** The most listened-to stations, for the sitemaps (only the fields a sitemap needs). */
export async function sitemapStations(file: number): Promise<{ id: string; name: string; updated: string }[]> {
  const p = new URLSearchParams({
    order: "clickcount",
    reverse: "true",
    hidebroken: "true",
    limit: String(SITEMAP_STATIONS_PER_FILE),
    offset: String((file - 1) * SITEMAP_STATIONS_PER_FILE),
  });
  const raw = await api<RawStation[]>(`/json/stations/search?${p}`, 86400);
  return raw.filter((s) => s.url_resolved || s.url).map((s) => ({ id: s.stationuuid, name: cleanName(s.name), updated: s.lastchangetime_iso8601 || "" }));
}

export function topStations(limit = 24) {
  return searchStations({ order: "clickcount", limit }, 900);
}

export function trendingStations(limit = 24) {
  return searchStations({ order: "clicktrend", limit }, 900);
}

// The three lists hold ~1,400 entries, but a page shows a dozen of them. So a country's English name and address,
// and a genre's or language's capitalised label, are worked out the first time a page reads them, then kept.
// Making them for every entry up front was most of a new Worker copy's first page (tmp/node-timing.mjs, 20 Nov 2026).

function lazyCountry(code: string, directoryName: string, count: number): Country {
  let name: string | undefined;
  let slug: string | undefined;
  const nameOf = () => (name ??= countryName(code, directoryName));
  return {
    code,
    count,
    get name() {
      return nameOf();
    },
    get slug() {
      return (slug ??= slugify(nameOf()) || code.toLowerCase());
    },
  };
}

function lazyLabel(name: string, slug: string, count: number): Genre & Language {
  let label: string | undefined;
  return {
    name,
    slug,
    count,
    get label() {
      return (label ??= titleCase(name));
    },
  };
}

// The directory's addresses for the three lists (also used by scripts/fetch-lists.ts to save a copy at build time).
export const LIST_PATHS = {
  countries: "/json/countries?hidebroken=true",
  languages: "/json/languages?hidebroken=true&order=stationcount&reverse=true",
  tags: "/json/tags?hidebroken=true&order=stationcount&reverse=true&limit=600",
} as const;

type RawCountry = { name: string; iso_3166_1: string; stationcount: number };
type RawLanguage = { name: string; iso_639: string | null; stationcount: number };
type RawTag = { name: string; stationcount: number };
export type RawLists = { countries: RawCountry[]; languages: RawLanguage[]; tags: RawTag[] };

// Lists given at start-up (the Worker's copy saved at build time). Requests then do no list work at all: measured on
// Cloudflare 21 Nov 2026, fetching and reading the three lists was most of a new copy's first request.
let preloaded: { countries: Country[]; languages: Language[]; genres: Genre[] } | null = null;

/** Takes the three lists as saved data and does all their work now (names, addresses, labels included). */
export function preloadLists(raw: RawLists) {
  const countries = countriesFrom(raw.countries);
  const languages = languagesFrom(raw.languages);
  const genres = genresFrom(raw.tags);
  // The names, addresses and labels are worked out lazily; asking for each one here does that work at start-up.
  for (const c of countries) void (c.name, c.slug);
  for (const l of languages) void l.label;
  for (const g of genres) void g.label;
  preloaded = { countries, languages, genres };
}

function countriesFrom(raw: RawCountry[]): Country[] {
  const byCode = new Map<string, Country>();
  for (const c of raw) {
    const code = (c.iso_3166_1 || "").toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || c.stationcount < 1) continue;
    const existing = byCode.get(code);
    if (existing) {
      existing.count += c.stationcount;
      continue;
    }
    byCode.set(code, lazyCountry(code, c.name, c.stationcount));
  }
  return [...byCode.values()].sort((a, b) => b.count - a.count);
}

export async function getCountries(): Promise<Country[]> {
  if (preloaded) return preloaded.countries;
  return remember("countries", 3600, async () => countriesFrom(await api<RawCountry[]>(LIST_PATHS.countries, 86400)));
}

export async function getLanguages(): Promise<Language[]> {
  if (preloaded) return preloaded.languages;
  return remember("languages", 3600, async () => languagesFrom(await api<RawLanguage[]>(LIST_PATHS.languages, 86400)));
}

function languagesFrom(raw: RawLanguage[]): Language[] {
  {
    const out: Language[] = [];
    const seen = new Set<string>();
    for (const l of raw) {
      // The cheap checks first: the address is made only for languages that get a page (250 of ~600).
      if (l.stationcount < 3) continue;
      const name = (l.name || "").trim().toLowerCase();
      if (!name) continue;
      const slug = nameSlug(name);
      if (seen.has(slug)) continue;
      seen.add(slug);
      out.push(lazyLabel(name, slug, l.stationcount));
    }
    return out;
  }
}

const NOISE_TAGS = /^(radio|fm|am|music|online|internet|live|stereo|webradio|web radio)$/;

export async function getGenres(): Promise<Genre[]> {
  if (preloaded) return preloaded.genres;
  return remember("genres", 3600, async () => genresFrom(await api<RawTag[]>(LIST_PATHS.tags, 86400)));
}

function genresFrom(raw: RawTag[]): Genre[] {
  {
    const out: Genre[] = [];
    const seen = new Set<string>();
    for (const t of raw) {
      if (t.stationcount < 8) continue;
      const name = (t.name || "").trim().toLowerCase();
      // Skip the noise tags that are not a kind of programme; the address is made only for the rest.
      if (!name || name.length > 32 || NOISE_TAGS.test(name)) continue;
      const slug = nameSlug(name);
      if (seen.has(slug)) continue;
      seen.add(slug);
      out.push(lazyLabel(name, slug, t.stationcount));
    }
    return out;
  }
}

export async function countryBySlug(slug: string): Promise<Country | null> {
  const list = await getCountries();
  const s = slug.toLowerCase();
  return list.find((c) => c.slug === s) ?? list.find((c) => c.code.toLowerCase() === s) ?? null;
}

/** Route params arrive decoded; slugs of names without latin letters are stored encoded. */
function sameSlug(stored: string, param: string): boolean {
  return stored === param || stored === encodeURIComponent(param.toLowerCase());
}

export async function genreBySlug(slug: string): Promise<Genre | null> {
  const list = await getGenres();
  const found = list.find((g) => sameSlug(g.slug, slug));
  if (found) return found;
  // A rarer genre that is not in the top list: shown if the directory has stations for it.
  let name = slug;
  try {
    name = decodeURIComponent(slug);
  } catch {
    /* already decoded */
  }
  name = name.replace(/-/g, " ").trim().toLowerCase();
  if (!name || name.length > 40) return null;
  return { name, label: titleCase(name), slug: nameSlug(name), count: 0 };
}

export async function languageBySlug(slug: string): Promise<Language | null> {
  const list = await getLanguages();
  return list.find((l) => sameSlug(l.slug, slug)) ?? null;
}
