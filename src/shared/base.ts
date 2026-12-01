// The folder the site sits in: "/" everywhere except the GitHub Pages copy, anupamkhosla.github.io/reactMusic/
// (owner, 1 Dec 2026: "let it show the actual website then. our code should work as frontendwebapp").
// Pages, the router and the templates all work with paths from the site's root ("/station/…"); only the address the
// browser shows and the links in the HTML carry the folder. Set at build time: Vite's `base` (VITE_BASE, see
// vite.config.ts) gives import.meta.env.BASE_URL in the browser bundle, process.env.VITE_BASE covers
// scripts/build-static.ts, and the Worker has neither, so it stays "/".
const viteEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
export const BASE: string = viteEnv?.BASE_URL || nodeEnv?.VITE_BASE || "/";

const FOLDER = BASE.slice(0, -1); // "/reactMusic", or "" at the root

/** A site path ("/top") as the browser address ("/reactMusic/top"). Other addresses are left as they are. */
export function withBase(path: string): string {
  if (!FOLDER || !path.startsWith("/") || path.startsWith("//") || path.startsWith(BASE)) return path;
  return FOLDER + path;
}

/** The browser's path ("/reactMusic/top") as a site path ("/top"). */
export function sitePath(pathname: string): string {
  if (!FOLDER) return pathname;
  if (pathname === FOLDER) return "/";
  return pathname.startsWith(BASE) ? pathname.slice(FOLDER.length) : pathname;
}

// href="/…", action="/…" and src="/…" in finished HTML, unless they already carry the folder.
const ROOT_LINK = FOLDER ? new RegExp(`(\\s(?:href|action|src)=")/(?!/|${FOLDER.slice(1)}/)`, "g") : null;

/** Puts the folder in front of every site link in a piece of HTML. Nothing to do at the root (the Worker). */
export function linksWithBase(markup: string): string {
  return ROOT_LINK ? markup.replace(ROOT_LINK, `$1${BASE}`) : markup;
}
