import { DEFAULTS } from "./sites.js";

export const loadSettings = () => chrome.storage.local.get(DEFAULTS);
export const saveSettings = (changes) => chrome.storage.local.set(changes);

// Passes live in session storage, so closing the browser ends them.
export async function loadPasses() {
  return (await chrome.storage.session.get({ passes: {} })).passes;
}

export async function grantPass(site, minutes) {
  const passes = await loadPasses();
  passes[site] = Date.now() + minutes * 60_000;
  await chrome.storage.session.set({ passes });
}
