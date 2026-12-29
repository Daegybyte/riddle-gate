// The phone's settings page. The "Riddles" part is the extension's options-ai.js.

import { loadSettings, saveSettings } from "./lib/settings.js";

const $ = (id) => document.getElementById(id);
const settings = await loadSettings();
const apps = JSON.parse(app.apps());
const guarded = new Set(JSON.parse(app.guardedApps()).map(({ id }) => id));

$("minutes").value = String(settings.passMinutes);
$("minutes").addEventListener("change", () => saveSettings({ passMinutes: Number($("minutes").value) }));
$("usage").addEventListener("click", () => app.askForUsage());
$("overlay").addEventListener("click", () => app.askForOverlay());
$("search").addEventListener("input", drawApps);
// The permission switches are in Android's settings, so look again whenever the player comes back.
document.addEventListener("visibilitychange", showStatus);

drawApps();
showStatus();

function drawApps() {
  const wanted = $("search").value.trim().toLowerCase();
  const shown = apps.filter(({ label }) => label.toLowerCase().includes(wanted));
  $("apps").replaceChildren(...shown.map(appRow));
}

function appRow({ id, label }) {
  const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: guarded.has(id) });
  box.addEventListener("change", () => {
    if (box.checked) guarded.add(id);
    else guarded.delete(id);
    app.setGuarded(JSON.stringify([...guarded]));
    showStatus();
  });
  const name = document.createElement("label");
  name.append(box, label);
  const row = document.createElement("li");
  row.append(name);
  return row;
}

function showStatus() {
  const { usage, overlay } = JSON.parse(app.permissions());
  $("need-usage").hidden = usage;
  $("need-overlay").hidden = overlay;
  $("setup").hidden = usage && overlay;
  $("status").textContent = statusText(usage && overlay);
}

function statusText(ready) {
  if (guarded.size === 0) return "Pick at least one app for Old Bracken to guard.";
  const count = guarded.size === 1 ? "1 app" : `${guarded.size} apps`;
  return ready ? `Old Bracken is guarding ${count}.` : `${count} chosen. Finish the steps above to start guarding.`;
}
