import { Game, GUESSES_PER_RIDDLE, RIDDLES_TO_WIN } from "./lib/game.js";
import { grantPass, loadSettings } from "./lib/settings.js";
import { guardedSite } from "./lib/sites.js";
import { chooseSource } from "./lib/source.js";

const $ = (id) => document.getElementById(id);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const WRONG = ["Bah! No.", "Wrong. The moss laughs at you.", "No, no, no. Think slower.", "Not even close to close."];
const RIGHT = ["Hrmph. Correct.", "Yes. Curse your cleverness.", "Right. Beginner's luck."];

const settings = await loadSettings();
const { destination, site } = readDestination();
const game = new Game(await chooseSource(settings));

$("aside").textContent = site
  ? `Old Bracken guards ${site}. Answer ${RIDDLES_TO_WIN} riddles and he will let you through.`
  : `A practice round. Answer ${RIDDLES_TO_WIN} riddles to beat Old Bracken.`;

$("form").addEventListener("submit", onGuess);
$("guess").addEventListener("input", () => game.prepare(), { once: true });
$("next").addEventListener("click", showNextRiddle);
$("leave").addEventListener("click", leave);
await showNextRiddle();

// Only ever continue to a site on the guard list, whatever the address bar says.
function readDestination() {
  try {
    const url = decodeURIComponent(location.hash.slice(1));
    const guarded = guardedSite(url, settings.sites);
    return guarded ? { destination: url, site: guarded } : {};
  } catch {
    return {};
  }
}

async function showNextRiddle() {
  $("next").hidden = true;
  $("play").hidden = true;
  $("speech").textContent = "Let me think of a good one...";
  const riddle = await game.nextRiddle();
  $("speech").textContent = game.solved === 0 ? "Answer me this." : "Then answer me this.";
  $("riddle").textContent = riddle.text;
  $("notice").textContent = game.source.notice;
  $("notice").hidden = !game.source.notice;
  $("hint").hidden = true;
  $("hint").textContent = `Hint: ${riddle.hint}`;
  $("feedback").textContent = guessesText();
  $("form").hidden = false;
  $("play").hidden = false;
  $("guess").value = "";
  $("guess").focus();
}

async function onGuess(event) {
  event.preventDefault();
  if ($("submit").disabled) return;
  const guess = $("guess").value.trim();
  if (!guess) return;

  $("submit").disabled = true;
  $("feedback").textContent = "Old Bracken scratches his chin...";
  const { result, comment, answer } = await game.guess(guess);
  $("submit").disabled = false;

  if (result === "solved") {
    $("progress").children[game.solved - 1].className = "lit";
    $("speech").textContent = comment || pick(RIGHT);
    if (game.won) return win();
    return offerNext(`${game.solved} of ${RIDDLES_TO_WIN} solved.`);
  }
  if (result === "wrong") {
    $("speech").textContent = comment || pick(WRONG);
    $("hint").hidden = false;
    $("feedback").textContent = guessesText();
    $("guess").select();
    return;
  }
  if (result === "out-of-guesses") {
    $("speech").textContent = "Ha! Out of guesses.";
    return offerNext(`It was: ${answer}. That one does not count.`);
  }
  $("speech").textContent = "I have lost my place.";
  offerNext("The AI judge could not be reached, so that riddle does not count against you.");
}

function offerNext(message) {
  $("form").hidden = true;
  $("feedback").textContent = message;
  $("next").hidden = false;
  $("next").focus();
}

async function win() {
  $("form").hidden = true;
  $("leave").hidden = true;
  if (!site) {
    $("feedback").textContent = "You win the practice round.";
    return;
  }
  await grantPass(site, settings.passMinutes);
  $("feedback").textContent = `The gate opens for ${settings.passMinutes} minutes.`;
  setTimeout(() => location.replace(destination), 1200);
}

function leave() {
  document.title = "Well chosen";
  $("play").hidden = $("next").hidden = $("leave").hidden = $("progress").hidden = true;
  $("speech").textContent = "Wise. The gate will still be here later.";
  $("aside").textContent = "You can close this tab.";
}

function guessesText() {
  const left = game.guessesLeft ?? GUESSES_PER_RIDDLE;
  return left === 1 ? "Last guess." : `${left} guesses left.`;
}
