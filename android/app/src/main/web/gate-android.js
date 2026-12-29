// Changes the extension's gate page where a phone differs from a browser tab.

const $ = (id) => document.getElementById(id);
const practice = !location.hash;

$("aside").hidden = true;
await import("./gate.js");
if (!practice) {
  // gate.js names the guarded site. Here that is a package name, so show the app's own name.
  const [{ id, label }] = JSON.parse(app.guardedApps());
  $("aside").textContent = $("aside").textContent.replace(id.toLowerCase(), label);
}
$("aside").hidden = false;

// There is no tab to close, so turning back leaves.
$("leave").addEventListener("click", () => {
  if (practice) location.replace("settings.html");
  else app.leave();
});
