import { guardedSite, hasPass } from "./lib/sites.js";
import { loadPasses, loadSettings } from "./lib/settings.js";

async function guard({ tabId, frameId, url, documentLifecycle }) {
  // Only whole pages count, not embedded videos or pages Chrome loads ahead of time.
  if (frameId !== 0 || documentLifecycle === "prerender") return;

  const { sites } = await loadSettings();
  const site = guardedSite(url, sites);
  if (!site || hasPass(await loadPasses(), site, Date.now())) return;

  const gate = chrome.runtime.getURL(`gate.html#${encodeURIComponent(url)}`);
  await chrome.tabs.update(tabId, { url: gate }).catch(() => {}); // The tab may have closed.
}

chrome.webNavigation.onBeforeNavigate.addListener(guard);
chrome.webNavigation.onCommitted.addListener(guard);
// YouTube changes videos without loading a new page. This catches that once a pass runs out.
chrome.webNavigation.onHistoryStateUpdated.addListener(guard);

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
});
