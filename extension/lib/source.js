// Gets riddles from the AI the player chose in settings. If that AI isn't ready,
// the game uses the riddles that ship with the extension.

import { askChrome, chromeAiStatus } from "./chrome-ai.js";
import { AiSource, BuiltInSource } from "./game.js";
import { Keeper } from "./keeper.js";
import { LocalAi } from "./local-ai.js";
import { askOllama, readyOllamaModel } from "./ollama.js";
import { OWN_KEY_AIS, savedKey } from "./own-key.js";

/** The player's choice, or a sensible default: Brave has no built-in AI. */
export const currentChoice = (settings) => settings.riddleSource ?? (navigator.brave ? "built-in" : "chrome");

export async function chooseSource(settings) {
  const choice = currentChoice(settings);
  const referee = await findReferee(choice);
  if (referee) {
    const { unseenRiddles } = await chrome.storage.local.get("unseenRiddles");
    return new AiSource(rememberProblems(choice, referee), {
      saved: unseenRiddles?.choice === choice ? unseenRiddles.riddles : [],
      save: (riddles) => chrome.storage.local.set({ unseenRiddles: { choice, riddles } }),
    });
  }
  const wantedAi = settings.riddleSource && choice !== "built-in";
  return new BuiltInSource({ notice: wantedAi ? "Your chosen AI isn't ready, so these are built-in riddles. You can fix that in settings." : "" });
}

async function findReferee(choice) {
  if (choice === "chrome" && (await chromeAiStatus()) === "available") return refereeFor(new LocalAi(askChrome));
  if (choice in OWN_KEY_AIS) {
    const saved = await savedKey(choice);
    // These skip the "solve your own riddle" check, which would cost the player extra.
    return saved && refereeFor(new LocalAi(OWN_KEY_AIS[choice].ask(saved), { solvesOwnRiddles: false }));
  }
  if (choice === "ollama") {
    const model = await readyOllamaModel();
    return model && refereeFor(new LocalAi(askOllama(model)));
  }
  return null;
}

async function refereeFor(ai) {
  const { recentAnswers } = await chrome.storage.local.get({ recentAnswers: [] });
  const keeper = new Keeper(ai, { recentAnswers });
  return {
    async startGame() {
      const riddles = await keeper.startGame();
      await chrome.storage.local.set({ recentAnswers: keeper.recentAnswers });
      return riddles;
    },
    judge: (riddle, guess) => keeper.judge(riddle, guess),
  };
}

/** The game quietly carries on when an AI fails, so settings shows the player what went wrong. */
function rememberProblems(choice, referee) {
  const watch = (job, action) => async (...args) => {
    try {
      const result = await action(...args);
      // Judging well does not mean writing works, so each job only clears its own problem.
      const { aiProblem } = await chrome.storage.local.get("aiProblem");
      if (aiProblem?.job === job) await chrome.storage.local.remove("aiProblem");
      return result;
    } catch (error) {
      await chrome.storage.local.set({ aiProblem: { choice, job, message: error.message } });
      throw error;
    }
  };
  return { startGame: watch("write", referee.startGame), judge: watch("judge", referee.judge) };
}
