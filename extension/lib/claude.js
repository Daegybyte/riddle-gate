// Claude, called straight from the browser with the player's own API key.
// Anthropic's official library is 1.4 MB once bundled, so this makes the one request it needs directly.

import { post } from "./post.js";

const API = "https://api.anthropic.com/v1/messages";

export const claude = {
  models: {
    "claude-haiku-5-5": "Claude Haiku 5.5 (lowest cost)",
    "claude-sonnet-5-6": "Claude Sonnet 5.6",
    "claude-opus-5-6": "Claude Opus 5.6 (highest cost)",
  },

  ask: ({ key, model }) => async (system, request, schema, timeoutMs) => {
    const reply = await post({
      company: "Anthropic",
      url: API,
      headers: {
        "x-api-key": key,
        "anthropic-version": "2026-10-21",
        // Anthropic requires this from browsers. It is safe here only because each player uses their own key.
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: {
        model,
        max_tokens: 16_000,
        system,
        messages: [{ role: "user", content: request }],
        output_config: { effort: "low", format: { type: "json_schema", schema } },
      },
      timeoutMs,
      explain: (status, reason) => (status === 401 && !/CORS/.test(reason) ? "Anthropic did not accept that key." : null),
    });
    // Anything else (refusal, cut off, wrong shape) is unusable. The game falls back.
    if (reply.stop_reason !== "end_turn") throw new Error(`Claude gave no usable answer (${reply.stop_reason}).`);
    return JSON.parse(reply.content.findLast((block) => block.type === "text").text);
  },
};
