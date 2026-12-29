// The rules of the game. Riddles come from a "source", so the rules do not care
// whether a riddle was written by AI or shipped with the extension.

import { BUILT_IN } from "./riddles.js";
import { isCloseMatch } from "./answers.js";

export const RIDDLES_TO_WIN = 3;
export const GUESSES_PER_RIDDLE = 3;

export class Game {
  constructor(source) {
    this.source = source;
    this.solved = 0;
  }

  get won() {
    return this.solved >= RIDDLES_TO_WIN;
  }

  /** Call when the player starts typing, so nothing is spent on people who turn back. */
  prepare() {
    this.source.prepare?.();
  }

  async nextRiddle() {
    this.riddle = await this.source.next();
    this.guessesLeft = GUESSES_PER_RIDDLE;
    return this.riddle;
  }

  /** Returns { result, comment?, answer? }. Result: solved, wrong, out-of-guesses or lost-riddle. */
  async guess(text) {
    let verdict;
    try {
      verdict = await this.source.judge(this.riddle, text);
    } catch {
      // The judge could not be reached. That is not the player's fault, so it costs nothing.
      return { result: "lost-riddle" };
    }
    if (verdict.correct) {
      this.solved += 1;
      return { result: "solved", comment: verdict.comment };
    }
    this.guessesLeft -= 1;
    if (this.guessesLeft > 0) return { result: "wrong", comment: verdict.comment };
    return { result: "out-of-guesses", answer: this.riddle.answer };
  }
}

/** Riddles that ship with the extension, in random order, with no repeats until all are used. */
export class BuiltInSource {
  /** `notice` tells the player why they are not getting AI riddles, if they asked for them. */
  constructor({ random = Math.random, notice = "" } = {}) {
    this.random = random;
    this.notice = notice;
    this.deck = [];
  }

  async next() {
    if (this.deck.length === 0) this.deck = [...BUILT_IN];
    const pick = Math.floor(this.random() * this.deck.length);
    return this.deck.splice(pick, 1)[0];
  }

  async judge(riddle, guess) {
    return { correct: isCloseMatch(riddle, guess) };
  }
}

/**
 * Riddles written by AI. The "referee" writes and judges them: Claude, Gemini,
 * Chrome's built-in AI or Ollama. It judges guesses on every riddle, built in or not.
 *
 * AI riddles nobody has seen yet are saved for the next game. Without any saved, the first
 * riddle is built in, so the player never waits while the AI writes. Built-in riddles also
 * fill in when the AI is slow or fails. `notice` tells the player whenever that happens.
 */
export class AiSource {
  constructor(referee, { fallback = new BuiltInSource(), patienceMs = 20_000, saved = [], save = async () => {} } = {}) {
    this.referee = referee;
    this.fallback = fallback;
    this.patienceMs = patienceMs;
    this.unseen = [...saved];
    this.save = save;
    this.notice = "";
  }

  async next() {
    const first = !this.opened;
    this.opened = true;
    this.notice = "";
    if (this.unseen.length === 0) {
      if (first) return this.#builtIn("This one is built in. The AI writes the next ones while you play.");
      await this.#waitForAi();
    }
    const riddle = this.unseen.shift();
    if (riddle) {
      await this.save(this.unseen);
      return { ...riddle, fromAi: true };
    }
    return this.#builtIn(this.writing
      ? "The AI is still writing, so this one is built in."
      : `The AI could not write riddles, so this one is built in. ${this.problem}`);
  }

  /** Starts the AI writing, unless it already is or there are enough riddles for a game. */
  prepare() {
    if (this.unseen.length < RIDDLES_TO_WIN) this.writing ??= this.#write();
  }

  async judge(riddle, guess) {
    try {
      return await this.referee.judge(riddle, guess);
    } catch (error) {
      if (riddle.fromAi) throw error;
      // Built-in riddles list their answers, so plain code can still judge them fairly.
      const { correct } = await this.fallback.judge(riddle, guess);
      return { correct, comment: correct ? "" : "The AI judge is away, so I went by my own list. Wrong." };
    }
  }

  async #write() {
    this.problem = "";
    try {
      this.unseen.push(...(await this.referee.startGame()));
      await this.save(this.unseen);
    } catch (error) {
      this.problem = error.message;
    }
    this.writing = null;
  }

  async #waitForAi() {
    this.prepare();
    let timer;
    await Promise.race([this.writing, new Promise((resolve) => { timer = setTimeout(resolve, this.patienceMs); })]);
    clearTimeout(timer);
  }

  #builtIn(notice) {
    this.notice = notice;
    return this.fallback.next();
  }
}
