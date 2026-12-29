import assert from "node:assert/strict";
import { test } from "node:test";
import { givesItselfAway, isCloseMatch, isExactMatch } from "../extension/lib/answers.js";
import { AiSource, BuiltInSource, Game } from "../extension/lib/game.js";
import { BUILT_IN } from "../extension/lib/riddles.js";
import { guardedSite, hasPass, parseSite } from "../extension/lib/sites.js";

test("guards a site and its subdomains, but not lookalikes", () => {
  const sites = ["youtube.com"];
  for (const url of ["https://youtube.com/", "https://www.youtube.com/watch?v=1", "http://m.youtube.com", "https://youtu.be/abc"]) {
    assert.equal(guardedSite(url, sites), "youtube.com", url);
  }
  for (const url of ["https://notyoutube.com", "https://youtube.com.evil.test", "https://a.test/?u=youtube.com", "javascript:alert(1)//youtube.com", "chrome://settings", "nonsense"]) {
    assert.equal(guardedSite(url, sites), null, url);
  }
});

test("reads site names the way people type them", () => {
  assert.equal(parseSite(" https://www.Reddit.com/r/all "), "reddit.com");
  assert.equal(parseSite("news.ycombinator.com"), "news.ycombinator.com");
  assert.equal(parseSite("youtu.be"), "youtube.com");
  for (const bad of ["", "reddit", "two words", "javascript:alert(1)", "file:///etc"]) assert.equal(parseSite(bad), null, bad);
});

test("a pass runs out", () => {
  assert.equal(hasPass({ "youtube.com": 100 }, "youtube.com", 99), true);
  assert.equal(hasPass({ "youtube.com": 100 }, "youtube.com", 100), false);
  assert.equal(hasPass({}, "youtube.com", 0), false);
});

test("accepts an answer however it is phrased", () => {
  const web = { answer: "spider web", accept: ["web"] };
  for (const guess of ["a spider web", "Spider Webs!", "is it the WEB?"]) assert.ok(isExactMatch(web, guess), guess);
  for (const guess of ["", "the", "spider", "website"]) assert.ok(!isExactMatch(web, guess), guess);
  assert.ok(isExactMatch({ answer: "café", accept: [] }, "cafe"));
});

test("forgives typos, but not different words", () => {
  const close = (answer, guess) => isCloseMatch({ answer, accept: [] }, guess);
  for (const [answer, guess] of [
    ["moon", "thee moon?"], ["moon", "mooon"], ["moon", "mono"], ["mirror", "a mirorr"], ["mushroom", "mushrom"],
    ["butterfly", "buterfley"], ["compass", "maybe a compas"], ["spider web", "spiderweb"],
  ]) assert.ok(close(answer, guess), guess);
  for (const [answer, guess] of [
    ["book", "look"], ["book", "boot"], ["moon", "noon"], ["moon", "sun"], ["snow", "show"], ["key", "kye"], ["seed", "tree"], ["moon", ""], ["bottle", "throttle"], ["bottle", "battle"], ["road", "train"], ["trail", "train"], ["clock", "cloak"],
  ]) assert.ok(!close(answer, guess), guess);
});

test("every built-in riddle is fair and solvable", () => {
  for (const riddle of BUILT_IN) {
    assert.ok(!givesItselfAway(riddle), `${riddle.answer} gives itself away`);
    assert.ok(isExactMatch(riddle, `a ${riddle.answer}`), riddle.answer);
    assert.equal(riddle.text.split("\n").length, 4, riddle.answer);
  }
  assert.equal(new Set(BUILT_IN.map((r) => r.answer)).size, BUILT_IN.length);
});

test("three solved riddles win", async () => {
  const game = new Game(new BuiltInSource());
  for (let i = 0; i < 3; i++) {
    assert.equal(game.won, false);
    const riddle = await game.nextRiddle();
    assert.equal((await game.guess(riddle.answer)).result, "solved");
  }
  assert.equal(game.won, true);
});

test("a failed riddle does not count, and earlier wins are kept", async () => {
  const game = new Game(new BuiltInSource());
  await game.guess((await game.nextRiddle()).answer);
  const { answer } = await game.nextRiddle();
  assert.equal((await game.guess("zzz")).result, "wrong");
  assert.equal((await game.guess("zzz")).result, "wrong");
  assert.deepEqual(await game.guess("zzz"), { result: "out-of-guesses", answer });
  assert.equal(game.solved, 1);
});

test("built-in riddles do not repeat within a deck", async () => {
  const source = new BuiltInSource();
  const seen = new Set();
  for (let i = 0; i < BUILT_IN.length; i++) seen.add((await source.next()).answer);
  assert.equal(seen.size, BUILT_IN.length);
});

const solveNext = async (game) => {
  const riddle = await game.nextRiddle();
  return game.guess(riddle.answer);
};

test("the game is playable when the AI is off", async () => {
  const startGame = async () => { throw new Error("offline"); };
  const game = new Game(new AiSource({ startGame }));
  for (let i = 0; i < 3; i++) assert.equal((await solveNext(game)).result, "solved");
  assert.equal(game.won, true);
});

test("opens with a built-in riddle, then uses AI riddles, without waiting forever", async () => {
  let finish;
  const startGame = () => new Promise((resolve) => { finish = resolve; });
  const game = new Game(new AiSource({ startGame }, { patienceMs: 5 }));
  assert.ok(!(await game.nextRiddle()).fromAi, "first riddle is built in");
  assert.ok(!(await game.nextRiddle()).fromAi, "slow AI is skipped");
  assert.match(game.source.notice, /still writing/);
  finish([{ text: "t", answer: "a", accept: [], hint: "h" }]);
  assert.ok((await game.nextRiddle()).fromAi, "late riddles still get used");
  assert.equal(game.source.notice, "");
});

test("the AI writes nothing until the player starts typing, and then only once", async () => {
  let games = 0;
  const game = new Game(new AiSource({ startGame: async () => { games += 1; return []; } }));
  await game.nextRiddle();
  assert.equal(games, 0);
  game.prepare();
  game.prepare();
  await game.nextRiddle();
  assert.equal(games, 1);
});

test("says so when the AI fails, and tries again for the next riddle", async () => {
  let tries = 0;
  const startGame = async () => {
    tries += 1;
    if (tries === 1) throw new Error("offline");
    return [{ text: "t", answer: "a", accept: [], hint: "h" }];
  };
  const game = new Game(new AiSource({ startGame }));
  await game.nextRiddle();
  assert.match(game.source.notice, /writes the next ones/);
  assert.ok(!(await game.nextRiddle()).fromAi);
  assert.match(game.source.notice, /could not write.*offline/);
  assert.ok((await game.nextRiddle()).fromAi);
  assert.equal(game.source.notice, "");
});

test("riddles nobody saw are saved, and open the next game", async () => {
  let saved = [];
  let written = 0;
  const startGame = async () => ["a", "b", "c", "d"].map((answer) => ({ text: "t", answer: answer + ++written, accept: [], hint: "h" }));
  const newGame = () => new Game(new AiSource({ startGame }, { saved, save: async (riddles) => { saved = [...riddles]; } }));
  const first = newGame();
  await first.nextRiddle();
  first.prepare();
  await first.nextRiddle();
  assert.equal(saved.length, 3);

  const second = newGame();
  assert.equal((await second.nextRiddle()).answer, "b2");
  assert.equal(second.source.notice, "");
  assert.equal(saved.length, 2);
  assert.equal(written, 4, "nothing is written until the player types");
});

test("the AI judges built-in riddles too, and plain code steps in if it can't", async () => {
  let online = true;
  const judge = async (_, guess) => {
    if (!online) throw new Error("offline");
    return { correct: guess === "earth's little sister", comment: "Hrmph." };
  };
  const game = new Game(new AiSource({ startGame: async () => [], judge }));
  await game.nextRiddle();
  assert.deepEqual(await game.guess("earth's little sister"), { result: "solved", comment: "Hrmph." });
  online = false;
  const { answer } = await game.nextRiddle();
  assert.equal((await game.guess("zzz")).result, "wrong");
  assert.equal((await game.guess(answer)).result, "solved");
});

test("losing the AI judge mid-game costs no guess and moves on", async () => {
  const referee = {
    startGame: async () => [{ text: "t", answer: "a", accept: [], hint: "h" }],
    judge: async () => { throw new Error("offline"); },
  };
  const game = new Game(new AiSource(referee));
  await game.nextRiddle();
  await game.nextRiddle();
  assert.equal((await game.guess("owl")).result, "lost-riddle");
  assert.equal(game.guessesLeft, 3);
  assert.ok((await game.nextRiddle()).answer);
});
