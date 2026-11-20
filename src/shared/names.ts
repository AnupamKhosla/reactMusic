// Names, slugs and links shared by the Worker and the browser.

const SLUG_MAX = 80;
const PLAIN_TEXT = /^[\x00-\x7f]*$/;

/**
 * "Rock & Roll" -> "rock-and-roll", "Café Olé" -> "cafe-ole". Plain-English text (most names) skips the accent removal
 * (normalize), which cost most of the time and changes nothing there. The rest stays built-in pattern replacement:
 * on a new Worker copy that beat a hand-written character loop (tmp/node-timing.mjs, 20 Nov 2026).
 */
export function slugify(text: string): string {
  const plain = PLAIN_TEXT.test(text) ? text : text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return plain
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX);
}

/** A slug for a free-text name that may have no latin letters (e.g. a Japanese genre). */
export function nameSlug(name: string): string {
  return slugify(name) || encodeURIComponent(name.trim().toLowerCase());
}

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(["en"], { type: "region" });
} catch {
  regionNames = null;
}

const SHORT_NAMES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  RU: "Russia",
  KR: "South Korea",
  KP: "North Korea",
  IR: "Iran",
  SY: "Syria",
  VN: "Vietnam",
  LA: "Laos",
  TZ: "Tanzania",
  BO: "Bolivia",
  VE: "Venezuela",
  MD: "Moldova",
  TW: "Taiwan",
  CZ: "Czechia",
};

/** "IN" -> "India". Falls back to the directory's own (often long, official) name. */
export function countryName(code: string, fallback = ""): string {
  const cc = (code || "").toUpperCase();
  if (SHORT_NAMES[cc]) return SHORT_NAMES[cc];
  if (cc.length === 2 && regionNames) {
    try {
      const name = regionNames.of(cc);
      if (name && name !== cc) return name;
    } catch {
      /* unknown code */
    }
  }
  return titleCase(fallback) || cc;
}

const SMALL_WORDS = new Set(["of", "and", "the", "de", "la", "del", "da", "do"]);

/** "the united kingdom of great britain" -> "The United Kingdom of Great Britain" */
export function titleCase(text: string): string {
  return (text || "")
    .trim()
    .split(/\s+/)
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Two letters for a station without a logo: "BBC Radio 1" -> "BR". Plain-English names (most) use a plain pattern:
 * the Unicode letter pattern gives the same result for them but costs ~275 µs to prepare on its first use (Mac,
 * tmp/fn-bench.mts, 21 Nov 2026), on every new Worker copy.
 */
export function initials(name: string): string {
  const words = name
    .replace(PLAIN_TEXT.test(name) ? /[^A-Za-z0-9\s]/g : /[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2);
  return letters.toUpperCase();
}

export const paths = {
  station: (s: { id: string; name: string }) => `/station/${slugify(s.name) || "station"}-${s.id}`,
  country: (slug: string) => `/country/${slug}`,
  genre: (slug: string) => `/genre/${slug}`,
  language: (slug: string) => `/language/${slug}`,
  search: (q: string) => `/search?q=${encodeURIComponent(q)}`,
};

const UUID_AT_END = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** "/station/bbc-radio-1-<uuid>" -> "<uuid>" */
export function stationIdFromSlug(slug: string): string | null {
  const m = UUID_AT_END.exec(slug || "");
  return m ? m[1].toLowerCase() : null;
}

function oneDecimal(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/**
 * "1,234", "12.3K", "1.2M". Plain code on purpose: the built-in number formatter takes ~8.5 ms to start the first
 * time, most of a fresh Worker's first page (measured with scripts/bench.ts, 18 Nov 2026).
 */
export function formatCount(n: number): string {
  const v = Math.round(n);
  if (v >= 999_950_000) return `${oneDecimal(v / 1_000_000_000)}B`;
  if (v >= 999_950) return `${oneDecimal(v / 1_000_000)}M`;
  if (v >= 10_000) return `${oneDecimal(v / 1000)}K`;
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
