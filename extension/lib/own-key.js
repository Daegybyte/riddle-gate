// AIs on the internet that each player uses with their own API key.

import { claude } from "./claude.js";
import { gemini } from "./gemini.js";
import { LocalAi } from "./local-ai.js";
import { forgetSecret, loadSecret, saveSecret } from "./secret.js";

/** Each one has `models` (id and name, cheapest first) and `ask({ key, model })`. */
export const OWN_KEY_AIS = { claude, gemini };

/** The saved key and model, or null if the player has not added a key. */
export async function savedKey(id) {
  const key = await loadSecret(`${id}Key`);
  if (!key) return null;
  const { models } = OWN_KEY_AIS[id];
  const model = (await chrome.storage.local.get(`${id}Model`))[`${id}Model`];
  // Companies retire models, so a saved one may be gone from the list.
  return { key, model: model in models ? model : Object.keys(models)[0] };
}

/**
 * Asks the AI to judge a sample guess, then saves the key. A real question proves that the key,
 * the model and the account all work. Throws an Error the player can read.
 */
export async function connectKey(id, key, model = Object.keys(OWN_KEY_AIS[id].models)[0]) {
  const sample = { text: "I light the night\nand pull the tide.", answer: "moon" };
  await new LocalAi(OWN_KEY_AIS[id].ask({ key, model })).judge(sample, "the moon");
  await saveSecret(`${id}Key`, key);
  await chrome.storage.local.set({ [`${id}Model`]: model });
}

export const forgetKey = (id) => forgetSecret(`${id}Key`);
