// Saves the directory's country, language and genre lists to data/lists.json, which the Worker loads at start-up
// (start-up work is not billed to requests; reading these lists per copy was most of a new copy's first request,
// measured 21 Nov 2026). Runs before every deploy (`npm run deploy`); the file is in git, so a deploy without network
// still has a copy. If the directory doesn't answer, the saved copy is kept as it is.
//   node scripts/fetch-lists.ts
import { readFileSync, writeFileSync } from "node:fs";
import { LIST_PATHS, type RawLists } from "../src/shared/radio.ts";

const FILE = new URL("../data/lists.json", import.meta.url);
const MIRRORS = ["de1.api.radio-browser.info", "de2.api.radio-browser.info"];

async function get(path: string): Promise<unknown[]> {
  let last: unknown;
  for (const host of MIRRORS) {
    try {
      const res = await fetch(`https://${host}${path}`, {
        headers: { "User-Agent": "LiveRadio/3 (+https://liveradio.anupamkhosla1993.workers.dev)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`${host} answered ${res.status}`);
      const body = await res.json();
      if (!Array.isArray(body) || body.length === 0) throw new Error(`${host} sent an empty list`);
      return body;
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

try {
  const lists = {
    countries: await get(LIST_PATHS.countries),
    languages: await get(LIST_PATHS.languages),
    tags: await get(LIST_PATHS.tags),
  } as RawLists;
  // Only the fields the site reads, to keep the Worker small.
  const slim: RawLists = {
    countries: lists.countries.map(({ name, iso_3166_1, stationcount }) => ({ name, iso_3166_1, stationcount })),
    languages: lists.languages.map(({ name, iso_639, stationcount }) => ({ name, iso_639, stationcount })),
    tags: lists.tags.map(({ name, stationcount }) => ({ name, stationcount })),
  };
  writeFileSync(FILE, JSON.stringify({ savedAt: new Date().toISOString(), ...slim }) + "\n");
  console.log(`Saved the directory lists: ${slim.countries.length} countries, ${slim.languages.length} languages, ${slim.tags.length} genres.`);
} catch (error) {
  const saved = JSON.parse(readFileSync(FILE, "utf8")) as { savedAt: string };
  console.warn(`The directory didn't answer (${String(error)}); keeping the lists saved ${saved.savedAt}.`);
}
