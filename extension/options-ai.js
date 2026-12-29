// The "Riddles" part of the settings page: choosing an AI and setting it up.

import { chromeAiStatus, downloadChromeAi } from "./lib/chrome-ai.js";
import { connectOllama, listModels, OLLAMA_PERMISSION, readyOllamaModel } from "./lib/ollama.js";
import { connectKey, forgetKey, OWN_KEY_AIS, savedKey } from "./lib/own-key.js";
import { loadSettings, saveSettings } from "./lib/settings.js";
import { currentChoice } from "./lib/source.js";

const $ = (id) => document.getElementById(id);
const OWN_KEY_NAMES = {
  claude: { name: "Claude", keysAt: "the Claude Console" },
  gemini: { name: "Gemini", keysAt: "Google AI Studio" },
};
const say = (message) => { $("ai-message").textContent = message; };
const NEW_RIDDLES = "It writes riddles while you play and judges your answers. Unused riddles are kept for next time.";
const UNTIL_THEN = "Until it is set up, you get the built-in riddles.";

if (navigator.brave) $("source").querySelector("[value=chrome]").remove();
$("source").value = currentChoice(await loadSettings());
if (!$("source").value) $("source").value = "built-in"; // An older choice that no longer exists.
$("source").addEventListener("change", async () => {
  await saveSettings({ riddleSource: $("source").value });
  say("");
  await show();
});

$("download").addEventListener("click", download);
for (const id of Object.keys(OWN_KEY_AIS)) {
  $(`${id}-form`).addEventListener("submit", (event) => saveKey(event, id));
  $(`${id}-model`).addEventListener("change", () => changeModel(id));
  $(`${id}-forget`).addEventListener("click", async () => {
    await forgetKey(id);
    await show();
    say(`Your key was deleted from this device. To stop it working anywhere, delete it in ${OWN_KEY_NAMES[id].keysAt} too.`);
  });
}
$("ollama-connect").addEventListener("click", connectToOllama);
$("ollama-model").addEventListener("change", () => useOllamaModel($("ollama-model").value));
await show();

async function show() {
  const choice = $("source").value;
  for (const panel of document.querySelectorAll(".panel")) panel.hidden = panel.dataset.choice !== choice;
  const describe = { chrome: showChrome, claude: showOwnKey, gemini: showOwnKey, ollama: showOllama };
  const status = await (describe[choice]?.(choice) ?? "Old Bracken picks from the riddles that come with Riddle Gate.");
  const { aiProblem } = await chrome.storage.local.get("aiProblem");
  const problem = aiProblem?.choice === choice ? ` Last time there was a problem: ${aiProblem.message}` : "";
  $("ai").textContent = status + problem;
}

async function showChrome() {
  const status = await chromeAiStatus();
  $("download").hidden = status !== "downloadable";
  return {
    available: `Chrome's built-in AI is on. ${NEW_RIDDLES}`,
    downloadable: `The download is several gigabytes. ${UNTIL_THEN}`,
    downloading: `Chrome is still downloading its AI. ${UNTIL_THEN}`,
  }[status] ?? "This browser or computer can't run Chrome's built-in AI, so you get the built-in riddles. You can choose another AI above.";
}

async function showOwnKey(id) {
  const saved = await savedKey(id);
  $(`${id}-form`).hidden = saved !== null;
  $(`${id}-ready`).hidden = saved === null;
  if (!saved) return UNTIL_THEN;
  $(`${id}-model`).replaceChildren(
    ...Object.entries(OWN_KEY_AIS[id].models).map(([model, name]) => new Option(name, model, false, model === saved.model)),
  );
  return `${OWN_KEY_NAMES[id].name} is on. ${NEW_RIDDLES}`;
}

async function showOllama() {
  const model = await readyOllamaModel();
  $("ollama-connect").hidden = model !== null;
  $("ollama-ready").hidden = model === null;
  if (!model) return UNTIL_THEN;
  $("ollama-model").replaceChildren(...(await listModels()).map((name) => new Option(name, name, false, name === model)));
  return `Ollama is on. ${NEW_RIDDLES}`;
}

async function download() {
  $("download").hidden = true;
  say("Starting the download...");
  try {
    await downloadChromeAi((part) => say(`Downloading: ${Math.round(part * 100)}%`));
    say("");
  } catch {
    say("The download did not finish. You can try again.");
  }
  await show();
}

async function saveKey(event, id) {
  event.preventDefault();
  const { name } = OWN_KEY_NAMES[id];
  $(`${id}-save`).disabled = true;
  say(`Asking ${name} a test question...`);
  try {
    await connectKey(id, $(`${id}-key`).value.trim());
    $(`${id}-key`).value = "";
    say(`${name} answered a test question. You are ready to play.`);
    await chrome.storage.local.remove("aiProblem");
    await show();
  } catch (error) {
    say(error.message);
  }
  $(`${id}-save`).disabled = false;
}

async function changeModel(id) {
  const { key } = await savedKey(id);
  say(`Asking ${OWN_KEY_NAMES[id].name} a test question...`);
  try {
    await connectKey(id, key, $(`${id}-model`).value);
    say("That model works.");
  } catch (error) {
    say(error.message);
  }
  await show();
}

async function connectToOllama() {
  // The browser only shows its permission question straight after a click, so ask first.
  const allowed = await chrome.permissions.request(OLLAMA_PERMISSION);
  if (!allowed) return say("Without that permission, Riddle Gate can't reach Ollama.");
  await useOllamaModel();
}

async function useOllamaModel(name) {
  const problem = await connectOllama(name);
  say({
    "not-running": "Ollama did not answer. Check that it is installed and running, then try again.",
    "no-models": "Ollama has no model on this computer yet. Download one first, for example by running: ollama pull gemma3:4b",
    "not-allowed": `Ollama is blocking this extension. Set the environment variable OLLAMA_ORIGINS to chrome-extension://${chrome.runtime.id} and restart Ollama, then try again.`,
  }[problem] ?? "Connected.");
  await show();
}
