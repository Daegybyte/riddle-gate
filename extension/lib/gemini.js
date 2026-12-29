// Google's Gemini, called straight from the browser with the player's own API key.

import { post } from "./post.js";

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export const gemini = {
  models: {
    "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite (lowest cost)",
    "gemini-3.8-flash": "Gemini 3.8 Flash",
  },

  ask: ({ key, model }) => async (system, request, schema, timeoutMs) => {
    const reply = await post({
      company: "Google",
      url: `${API}/${model}:generateContent`,
      headers: { "x-goog-api-key": key },
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: request }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          thinkingConfig: { thinkingLevel: "LOW" },
        },
      },
      timeoutMs,
      explain(status, reason) {
        if (/API key not valid/i.test(reason)) return "Google did not accept that key.";
        // Google's own message is several lines of quota names.
        if (status === 429) return "Google says this key has reached its limit for now. Try again later.";
        return null;
      },
    });
    // Anything else (blocked, cut off) is unusable. The game falls back.
    const answer = reply.candidates?.[0];
    if (answer?.finishReason !== "STOP") {
      throw new Error(`Gemini gave no usable answer (${answer?.finishReason ?? reply.promptFeedback?.blockReason ?? "empty"}).`);
    }
    return JSON.parse(answer.content.parts.filter((part) => part.text && !part.thought).map((part) => part.text).join(""));
  },
};
