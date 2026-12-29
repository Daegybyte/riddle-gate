// Writes, judges and solves riddles with whichever AI the player chose.
// `ask(system, request, schema, timeoutMs)` is the only part that differs between AIs:
// see chrome-ai.js, claude.js, gemini.js and ollama.js.

import { JUDGE, WRITER, judgeRequest, writeRequest } from "./prompts.js";

const SOLVER = "You solve riddles. Reply with the single best answer, in one to three words.";

const text = { type: "string" };
const object = (properties) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});
const RIDDLES = object({
  riddles: { type: "array", items: object({ text, answer: text, accept: { type: "array", items: text }, hint: text }) },
});
const VERDICT = object({ correct: { type: "boolean" }, comment: text });
const SOLUTION = object({ answer: text });

export class LocalAi {
  constructor(ask, { solvesOwnRiddles = true } = {}) {
    this.ask = ask;
    if (!solvesOwnRiddles) this.solve = null;
  }

  async write(count, avoid) {
    const { riddles } = await this.ask(WRITER, writeRequest(count, avoid), RIDDLES, 90_000);
    return riddles.filter(isRiddle).map((riddle) => ({ ...riddle, text: inLines(riddle.text) }));
  }

  async judge(riddle, guess) {
    const { correct, comment } = await this.ask(JUDGE, judgeRequest(riddle, guess), VERDICT, 20_000);
    if (typeof correct !== "boolean" || typeof comment !== "string") throw new Error("Unusable verdict");
    return { correct, comment };
  }

  /** Small models write some riddles that make no sense. Solving them blind weeds those out. */
  async solve(riddleText) {
    const { answer } = await this.ask(SOLVER, riddleText, SOLUTION, 20_000);
    return String(answer);
  }
}

/** Some models ignore the request for line breaks. Split at slashes, or else after punctuation. */
function inLines(text) {
  const spaced = text.trim().replace(/\\n|\s\/\s/g, "\n");
  return spaced.includes("\n") ? spaced : spaced.replace(/([,.;:!?])\s+/g, "$1\n");
}

const isText = (value) => typeof value === "string";
const isRiddle = (r) => isText(r?.text) && isText(r.answer) && isText(r.hint) && Array.isArray(r.accept) && r.accept.every(isText);
