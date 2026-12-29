// Checks everything the AI writes before the player sees it.

import { givesItselfAway, isCloseMatch, isExactMatch, normalise } from "./answers.js";

const RIDDLES_PER_GAME = 4; // The first riddle is built in, so two to win plus two spares.
const RECENT_ANSWERS = 40;

export class Keeper {
  constructor(ai, { recentAnswers = [] } = {}) {
    this.ai = ai;
    this.recentAnswers = recentAnswers;
  }

  /** Riddles for one game, without the ones that are broken or make no sense. */
  async startGame() {
    const written = await this.ai.write(RIDDLES_PER_GAME, this.recentAnswers);
    const riddles = await this.#keepSolvable(this.#keepGood(written));
    if (riddles.length === 0) throw new Error("It wrote riddles, but none of them passed the checks.");
    return riddles;
  }

  async judge(riddle, guess) {
    // Plain code first: it is instant and free, and catches the right answer and small typos.
    if (isCloseMatch(riddle, guess)) return { correct: true, comment: "" };
    const verdict = await this.ai.judge(riddle, guess);
    // The AI is told not to leak the answer. This makes sure of it.
    const leaks = !verdict.correct && givesItselfAway({ ...riddle, text: verdict.comment, hint: "" });
    return leaks ? { correct: false, comment: "" } : verdict;
  }

  #keepGood(written) {
    const good = [];
    const used = new Set(this.recentAnswers);
    for (const riddle of written) {
      const answer = normalise(riddle.answer);
      const lines = riddle.text.split("\n").filter((line) => line.trim());
      const usable =
        answer && riddle.hint.trim() && lines.length >= 2 && lines.length <= 8 &&
        riddle.text.length <= 400 && !used.has(answer) && !givesItselfAway(riddle);
      if (!usable) continue;
      used.add(answer);
      good.push(riddle);
      this.recentAnswers.push(answer);
    }
    this.recentAnswers = this.recentAnswers.slice(-RECENT_ANSWERS);
    return good;
  }

  /** If the AI can solve riddles, it must reach the same answer from the riddle alone. */
  async #keepSolvable(riddles) {
    if (!this.ai.solve) return riddles;
    const solvable = [];
    for (const riddle of riddles) {
      const answer = await this.ai.solve(riddle.text).catch(() => "");
      if (isExactMatch(riddle, answer)) solvable.push(riddle);
    }
    return solvable;
  }
}
