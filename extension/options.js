import { loadSettings, saveSettings } from "./lib/settings.js";
import { parseSite } from "./lib/sites.js";

const $ = (id) => document.getElementById(id);
const settings = await loadSettings();

$("minutes").value = String(settings.passMinutes);
$("minutes").addEventListener("change", () => saveSettings({ passMinutes: Number($("minutes").value) }));

$("add").addEventListener("submit", async (event) => {
  event.preventDefault();
  const site = parseSite($("site").value);
  if (!site) return say("That does not look like a site address. Try something like reddit.com.");
  if (settings.sites.includes(site)) return say(`${site} is already guarded.`);
  await setSites([...settings.sites, site]);
  $("site").value = "";
  say(`${site} is now guarded.`);
});

drawSites();

async function setSites(sites) {
  settings.sites = sites;
  await saveSettings({ sites });
  drawSites();
}

function drawSites() {
  $("sites").replaceChildren(
    ...settings.sites.map((site) => {
      const item = document.createElement("li");
      const remove = document.createElement("button");
      remove.className = "quiet";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${site}`);
      remove.addEventListener("click", () => setSites(settings.sites.filter((s) => s !== site)));
      item.append(site, remove);
      return item;
    }),
  );
}

function say(message) {
  $("message").textContent = message;
}
