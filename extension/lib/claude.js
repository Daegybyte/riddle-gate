// Claude, called straight from the browser with the player's own API key.
// Anthropic's official library is 1.4 MB once bundled, so this makes the one request it needs directly.

import { LocalAi } from "./local-ai.js";
import { forgetSecret, loadSecret, saveSecret } from "./secret.js";

const API = "https://api.anthropic.com/v1/messages";

export const CLAUDE_MODELS = {
  "claude-haiku-5-5": "Claude Haiku 5.5 (lowest cost)",
  "claude-sonnet-5-6": "Claude Sonnet 5.6",
  "claude-opus-5-6": "Claude Opus 5.6 (highest cost)",
};
const DEFAULT_MODEL = "claude-haiku-5-5";

/** The saved key and model, or null if the player has not added a key. */
export async function savedClaude() {
  const key = await loadSecret("claudeKey");
  if (!key) return null;
  const { claudeModel } = await chrome.storage.local.get({ claudeModel: DEFAULT_MODEL });
  return { key, model: claudeModel };
}

/**
 * Asks Claude to judge a sample guess, then saves the key. A real question proves that the key,
 * the model and the account's credit all work. Throws an Error the player can read.
 */
export async function connectClaude(key, model = DEFAULT_MODEL) {
  const sample = { text: "I light the night\nand pull the tide.", answer: "moon" };
  await new LocalAi(askClaude({ key, model })).judge(sample, "the moon");
  await saveSecret("claudeKey", key);
  await chrome.storage.local.set({ claudeModel: model });
}

export const forgetClaude = () => forgetSecret("claudeKey");

export const askClaude = ({ key, model }) => async (system, request, schema, timeoutMs) => {
  const reply = await send(key, {
    model,
    max_tokens: 16_000,
    system,
    messages: [{ role: "user", content: request }],
    output_config: { effort: "low", format: { type: "json_schema", schema } },
  }, timeoutMs);
  // Anything else (refusal, cut off, wrong shape) is unusable. The game falls back.
  if (reply.stop_reason !== "end_turn") throw new Error(`Claude gave no usable answer (${reply.stop_reason}).`);
  return JSON.parse(reply.content.findLast((block) => block.type === "text").text);
};

async function send(key, body, timeoutMs) {
  let response;
  try {
    response = await fetch(API, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2026-10-21",
        // Anthropic requires this from browsers. It is safe here only because each player uses their own key.
        "anthropic-dangerous-direct-browser-access": "true",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new Error(error.name === "TimeoutError"
      ? "Claude took too long to answer."
      : "Could not reach Anthropic. Check your internet connection.");
  }
  const reply = await response.json().catch(() => ({}));
  if (response.ok) return reply;
  const reason = reply.error?.message ?? `error ${response.status}`;
  if (response.status === 401 && !/CORS/.test(reason)) throw new Error("Anthropic did not accept that key.");
  throw new Error(`Anthropic said: ${reason}`);
}
