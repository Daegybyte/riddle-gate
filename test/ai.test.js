import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { claude } from "../extension/lib/claude.js";
import { gemini } from "../extension/lib/gemini.js";
import { Keeper } from "../extension/lib/keeper.js";
import { LocalAi } from "../extension/lib/local-ai.js";

const riddle = (answer, changes = {}) => ({ text: "Line one\nLine two", answer, accept: [], hint: "Think.", ...changes });
const fakeAi = (changes = {}) => ({
  write: async () => ["owl", "bell", "boat", "kite"].map((answer) => riddle(answer)),
  judge: async () => ({ correct: false, comment: "No." }),
  ...changes,
});

test("throws out AI riddles that are broken", async () => {
  const write = async () => [
    riddle("owl", { text: "I am an owl\nWho am I" }),
    riddle("bell", { hint: "It is a bell." }),
    riddle("boat", { text: "Only one line" }),
    riddle("   "),
    riddle("kite"),
    riddle("a Kite"),
  ];
  const keeper = new Keeper(fakeAi({ write }));
  assert.deepEqual((await keeper.startGame()).map((r) => r.answer), ["kite"]);
  await assert.rejects(keeper.startGame(), /none of them passed/, "recent answers are not reused");
});

test("drops riddles the AI cannot solve itself", async () => {
  const keeper = new Keeper(fakeAi({ solve: async () => "an owl" }));
  assert.deepEqual((await keeper.startGame()).map((r) => r.answer), ["owl"]);
});

test("keeps riddles whose line breaks are missing", async () => {
  const texts = [
    "I have a face but never frown, I hang above the sleeping town.",
    "I have a face / I never frown / I hang above / the sleeping town",
    "I have a face\\nI never frown",
  ];
  const answers = ["clock", "owl", "bell"];
  const ask = async () => ({ riddles: texts.map((text, i) => riddle(answers[i], { text })) });
  const kept = await new Keeper(new LocalAi(ask, { solvesOwnRiddles: false })).startGame();
  assert.deepEqual(kept.map((r) => r.text.split("\n").length), [2, 4, 2]);
});

test("right answers and typos skip the AI judge", async () => {
  const keeper = new Keeper(fakeAi({ judge: async () => assert.fail("should not be called") }));
  assert.equal((await keeper.judge(riddle("owl"), "An owl!")).correct, true);
  assert.equal((await keeper.judge(riddle("moon"), "thee moon?")).correct, true);
});

test("the AI judge decides everything else, and cannot leak the answer", async () => {
  const judge = async (_, guess) =>
    guess === "night bird" ? { correct: true, comment: "Fine." } : { correct: false, comment: "No, it was an OWL." };
  const keeper = new Keeper(fakeAi({ judge }));
  assert.deepEqual(await keeper.judge(riddle("owl"), "night bird"), { correct: true, comment: "Fine." });
  assert.deepEqual(await keeper.judge(riddle("owl"), "cat"), { correct: false, comment: "" });
});

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

test("sends Claude a well-formed request and rejects unusable replies", async () => {
  let sent;
  let reply;
  globalThis.fetch = async (url, options) => {
    sent = { url, headers: options.headers, body: JSON.parse(options.body) };
    return Response.json(reply.body, { status: reply.status ?? 200 });
  };
  const say = (text, stop_reason = "end_turn") => ({ body: { stop_reason, content: [{ type: "text", text }] } });
  const ai = new LocalAi(claude.ask({ key: "k", model: "claude-haiku-5-5" }));
  const judge = () => ai.judge(riddle("owl"), "night bird");

  reply = say(JSON.stringify({ correct: true, comment: "Hrmph." }));
  assert.deepEqual(await judge(), { correct: true, comment: "Hrmph." });
  assert.equal(sent.url, "https://api.anthropic.com/v1/messages");
  assert.equal(sent.headers["x-api-key"], "k");
  assert.equal(sent.body.model, "claude-haiku-5-5");
  assert.equal(sent.body.output_config.format.type, "json_schema");
  assert.equal(JSON.parse(sent.body.messages[0].content).players_guess, "night bird");

  for (const bad of [say("", "refusal"), say(`{"correct":tr`, "max_tokens"), say(`{"correct":"maybe","comment":""}`), say("not json")]) {
    reply = bad;
    await assert.rejects(judge());
  }
  reply = { status: 401, body: { error: { message: "invalid x-api-key" } } };
  await assert.rejects(judge(), /did not accept that key/);
  reply = { status: 429, body: { error: { message: "Too many requests" } } };
  await assert.rejects(judge(), /Too many requests/);
});

test("sends Gemini a well-formed request and rejects unusable replies", async () => {
  let sent;
  let reply;
  globalThis.fetch = async (url, options) => {
    sent = { url, headers: options.headers, body: JSON.parse(options.body) };
    return Response.json(reply.body, { status: reply.status ?? 200 });
  };
  const say = (text, finishReason = "STOP") => ({
    body: { candidates: [{ finishReason, content: { parts: [{ text: "Hmm", thought: true }, { text }] } }] },
  });
  const ai = new LocalAi(gemini.ask({ key: "k", model: "gemini-3.5-flash-lite" }));
  const judge = () => ai.judge(riddle("owl"), "night bird");

  reply = say(JSON.stringify({ correct: true, comment: "Hrmph." }));
  assert.deepEqual(await judge(), { correct: true, comment: "Hrmph." });
  assert.equal(sent.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
  assert.equal(sent.headers["x-goog-api-key"], "k");
  assert.ok(sent.body.generationConfig.responseJsonSchema.properties.correct);
  assert.equal(JSON.parse(sent.body.contents[0].parts[0].text).players_guess, "night bird");

  for (const bad of [say("", "SAFETY"), say(`{"correct":tr`, "MAX_TOKENS"), say("not json"), { body: {} }]) {
    reply = bad;
    await assert.rejects(judge());
  }
  reply = { body: { promptFeedback: { blockReason: "OTHER" } } };
  await assert.rejects(judge(), /no usable answer \(OTHER\)/);
  reply = { status: 400, body: { error: { message: "API key not valid. Please pass a valid API key." } } };
  await assert.rejects(judge(), /did not accept that key/);
  reply = { status: 429, body: { error: { message: "Quota exceeded for metric: x" } } };
  await assert.rejects(judge(), /reached its limit/);
});
