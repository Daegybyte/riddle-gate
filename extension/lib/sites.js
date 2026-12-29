// Decides which addresses are guarded. No browser APIs here, so it is easy to test.

export const DEFAULTS = { sites: ["youtube.com"], passMinutes: 15, riddleSource: null };

// Short links count as the site they lead to. Otherwise one link would mean two games.
const ALIASES = { "youtu.be": "youtube.com" };

/** Turn what someone typed ("https://www.Reddit.com/r/all") into "reddit.com", or null. */
export function parseSite(input) {
  const text = input.trim();
  if (!text) return null;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!isWebUrl(url)) return null;
  const host = url.hostname.replace(/^www\./, "");
  return host.includes(".") ? (ALIASES[host] ?? host) : null;
}

/** The guarded site an address belongs to, or null. Subdomains count: m.youtube.com is youtube.com. */
export function guardedSite(address, sites) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (!isWebUrl(url)) return null;
  const host = ALIASES[url.hostname] ?? url.hostname;
  return sites.find((s) => host === s || host.endsWith(`.${s}`)) ?? null;
}

export function hasPass(passes, site, now) {
  return (passes[site] ?? 0) > now;
}

function isWebUrl(url) {
  return url.protocol === "https:" || url.protocol === "http:";
}
