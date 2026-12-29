// Plays the real extension in Chromium. YouTube itself is replaced by a stand-in page.
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { BUILT_IN } from "../extension/lib/riddles.js";

const shots = process.env.SHOTS;
let context, id;
const open = [];
const copies = [];
const realExtension = fileURLToPath(new URL("../extension", import.meta.url));

before(async () => {
  ({ context, id } = await launch(realExtension));
});
after(async () => {
  for (const { context, profile } of open) {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
  for (const folder of copies) await rm(folder, { recursive: true, force: true });
});

// Tests can't click the browser's permission question, so this copy already has the permissions.
async function copyWithPermissions() {
  const folder = await mkdtemp(join(tmpdir(), "riddle-copy-"));
  copies.push(folder);
  await cp(realExtension, folder, { recursive: true });
  const manifest = JSON.parse(await readFile(join(folder, "manifest.json"), "utf8"));
  manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_host_permissions;
  await writeFile(join(folder, "manifest.json"), JSON.stringify(manifest));
  return folder;
}

async function launch(extension) {
  const profile = await mkdtemp(join(tmpdir(), "riddle-"));
  const context = await chromium.launchPersistentContext(profile, {
    // CHROMIUM_PATH is optional. Without it, Playwright uses the browser it installed.
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, headless: false } : { channel: "chromium" }),
    viewport: { width: 1280, height: 800 },
    args: ["--hide-scrollbars", ...(process.env.CHROMIUM_PATH ? ["--headless=new"] : []), `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  open.push({ context, profile });
  await context.route(/youtube\.com|reddit\.com/, (r) => r.fulfill({ contentType: "text/html", body: "<title>The site</title>" }));
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return { context, id: new URL(worker.url()).host };
}

async function visit(url, within = context) {
  const page = await within.newPage();
  page.on("pageerror", (e) => assert.fail(e));
  await page.goto(url).catch(() => {}); // The gate interrupts the first load.
  return page;
}
const shoot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const guess = async (page, text) => {
  await page.fill("#guess", text);
  await page.click("#submit");
};

const solveBuiltIn = async (page) => {
  await page.waitForSelector("#form:visible");
  const text = await page.textContent("#riddle");
  await guess(page, BUILT_IN.find((r) => r.text === text).answer);
};

test("three riddles open YouTube, and the pass is remembered", async () => {
  const page = await visit("https://www.youtube.com/watch?v=abc&t=5");
  await page.waitForSelector("#form:visible");
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector("#form:visible");
    if (i === 0) {
      await shoot(page, "gate");
      await guess(page, "a scarecrow");
      await page.waitForSelector("#hint:visible");
      await shoot(page, "wrong");
    }
    await solveBuiltIn(page);
    if (i < 2) await page.click("#next");
  }
  await page.waitForURL("https://www.youtube.com/watch?v=abc&t=5");

  const again = await visit("https://m.youtube.com/");
  assert.equal(await again.title(), "The site");
});

test("other sites are left alone until they are added", async () => {
  const before = await visit("https://www.reddit.com/");
  assert.equal(await before.title(), "The site");

  const options = await visit(`chrome-extension://${id}/options.html`);
  await options.fill("#site", "https://www.reddit.com/r/all");
  await options.click("#add button");
  await options.waitForSelector("text=reddit.com is now guarded.");

  const page = await visit("https://www.reddit.com/");
  await page.waitForSelector("#form:visible");
  await page.click("#leave");
  assert.match(await page.textContent("#speech"), /Wise/);

  await options.click("[aria-label='Remove reddit.com']");
  const freed = await visit("https://www.reddit.com/");
  assert.equal(await freed.title(), "The site");
});

test("the gate never forwards to a site that is not guarded", async () => {
  const page = await visit(`chrome-extension://${id}/gate.html#${encodeURIComponent("https://evil.test/")}`);
  await page.waitForSelector("#form:visible");
  assert.match(await page.textContent("#aside"), /practice/);

  // Three wrong guesses show the answer and offer another riddle.
  for (const feedback of ["2 guesses left.", "Last guess.", "It was: "]) {
    await guess(page, "zzz");
    await page.waitForSelector(`text=${feedback}`);
  }
  assert.equal(await page.isVisible("#next"), true);
});

test("plays with Chrome's built-in AI, faked, and contacts nobody", async () => {
  const chromeAi = await launch(realExtension);
  const requests = [];
  chromeAi.context.on("request", (r) => requests.push(r.url()));
  await chromeAi.context.addInitScript(() => {
    const replies = {
      riddles: { riddles: [
        { text: "Chrome one\nSecond line", answer: "owl", accept: [], hint: "Hm." },
        { text: "Nonsense\nSecond line", answer: "bell", accept: [], hint: "Hm." },
      ] },
      correct: { correct: true, comment: "The browser agrees." },
      answer: { answer: "an owl" },
    };
    const LanguageModel = {
      availability: async () => localStorage.model ?? "downloadable",
      create: async ({ monitor }) => {
        monitor?.({ addEventListener: (_, listener) => listener({ loaded: 0.5 }) });
        localStorage.model = "available";
        return {
          prompt: async (_, { responseConstraint }) => JSON.stringify(replies[Object.keys(responseConstraint.properties)[0]]),
          destroy() {},
        };
      },
    };
    Object.defineProperty(globalThis, "LanguageModel", { value: LanguageModel, configurable: true });
  });

  const options = await visit(`chrome-extension://${chromeAi.id}/options.html`, chromeAi.context);
  await options.click("#download");
  await options.waitForSelector("text=Chrome's built-in AI is on.");
  await shoot(options, "options");

  const page = await visit(`chrome-extension://${chromeAi.id}/gate.html`, chromeAi.context);
  await solveBuiltIn(page);
  await page.click("#next");
  await page.waitForSelector("text=Chrome one");
  await guess(page, "night bird");
  await page.waitForSelector("text=The browser agrees.");
  await page.click("#next");
  await solveBuiltIn(page); // The nonsense riddle was dropped, so a built-in one fills in.
  await page.waitForSelector("text=You win the practice round.");

  assert.deepEqual(requests.filter((url) => !url.startsWith("chrome-extension://")), []);
});

test("in Brave, connects to Ollama, explains what is wrong, and plays, all faked", async () => {
  const brave = await launch(await copyWithPermissions());
  await brave.context.addInitScript(() => {
    navigator.brave = {};
    const LanguageModel = { availability: async () => "downloadable" }; // Must not be believed.
    Object.defineProperty(globalThis, "LanguageModel", { value: LanguageModel, configurable: true });
  });
  const options = await visit(`chrome-extension://${brave.id}/options.html`, brave.context);
  await options.waitForSelector("text=Old Bracken picks");
  assert.equal(await options.locator("#source [value=chrome]").count(), 0);
  await options.selectOption("#source", "ollama");
  await options.click("#ollama-connect");
  await options.waitForSelector("text=Ollama did not answer");

  let models = [];
  let allowedOrigin = "nobody";
  const replies = {
    riddles: { riddles: [{ text: "Ollama one\nSecond line", answer: "owl", accept: [], hint: "Hm." }] },
    correct: { correct: true, comment: "The llama agrees." },
    answer: { answer: "owl" },
  };
  const ollama = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { origin } = request.headers;
    if (origin && origin !== allowedOrigin) return response.writeHead(403).end();
    if (request.url === "/api/tags") return response.end(JSON.stringify({ models }));
    if (request.url === "/api/show") return response.end("{}");
    const { model, format } = JSON.parse(body);
    assert.equal(model, "gemma3:4b");
    response.end(JSON.stringify({ message: { content: JSON.stringify(replies[Object.keys(format.properties)[0]]) } }));
  }).listen(11434, "127.0.0.1");
  try {
    await options.click("#ollama-connect");
    await options.waitForSelector("text=Ollama has no model");
    models = [
      { name: "big:cloud", remote_host: "https://ollama.com" },
      { name: "embedder", capabilities: ["embedding"] },
      { name: "gemma3:4b", capabilities: ["completion"] },
    ];
    await options.click("#ollama-connect");
    await options.waitForSelector(`text=OLLAMA_ORIGINS to chrome-extension://${brave.id}`);
    await shoot(options, "brave-blocked");
    allowedOrigin = `chrome-extension://${brave.id}`;
    await options.click("#ollama-connect");
    await options.waitForSelector("text=Ollama is on.");
    assert.deepEqual(await options.locator("#ollama-model option").allTextContents(), ["gemma3:4b"]);
    await shoot(options, "brave-on");

    const page = await visit("https://www.youtube.com/", brave.context);
    await solveBuiltIn(page);
    await page.click("#next");
    await page.waitForSelector("text=Ollama one");
    await guess(page, "night bird");
    await page.waitForSelector("text=The llama agrees.");
  } finally {
    ollama.closeAllConnections();
    ollama.close();
  }
});

test("plays with Claude using the player's own key, faked, and keeps the key private", async () => {
  const KEY = "sk-ant-test-key";
  const claude = await launch(realExtension);
  const sent = [];
  let outOfCredit = false;
  const replies = {
    riddles: { riddles: ["owl", "bell"].map((answer) => ({ text: `Claude ${answer.length}, on one line`, answer, accept: [], hint: "Hm." })) },
    correct: { correct: true, comment: "Claude agrees." },
  };
  await claude.context.route("https://api.anthropic.com/**", async (route) => {
    const request = route.request();
    const answer = (status, body) => route.fulfill({
      status, contentType: "application/json", body: JSON.stringify(body), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    });
    if (request.method() === "OPTIONS") return answer(200, {});
    if (request.headers()["x-api-key"] !== KEY) return answer(401, { error: { message: "invalid x-api-key" } });
    if (outOfCredit) return answer(400, { error: { message: "Your credit balance is too low." } });
    const body = request.postDataJSON();
    sent.push(body);
    const text = JSON.stringify(replies[Object.keys(body.output_config.format.schema.properties)[0]]);
    return answer(200, { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text }] });
  });

  const options = await visit(`chrome-extension://${claude.id}/options.html`, claude.context);
  await options.selectOption("#source", "claude");
  await shoot(options, "claude-setup");
  await options.fill("#claude-key", "wrong");
  await options.click("#claude-save");
  await options.waitForSelector("text=Anthropic did not accept that key.");
  await options.fill("#claude-key", KEY);
  await options.click("#claude-save");
  await options.waitForSelector("text=Claude is on.");
  await shoot(options, "claude-on");
  sent.length = 0; // The test question.
  assert.ok(!JSON.stringify(await options.evaluate(() => chrome.storage.local.get())).includes(KEY), "key is stored encrypted");

  const page = await visit("https://www.youtube.com/watch?v=secret", claude.context);
  await page.waitForSelector("#form:visible");
  assert.equal(sent.length, 0, "opening the gate costs nothing");
  await guess(page, "night bird"); // Claude judges built-in riddles too.
  await page.waitForSelector("text=Claude agrees.");
  await page.click("#next");
  await page.waitForSelector("text=Claude 3");
  assert.equal(await page.isVisible("#notice"), false);
  await guess(page, "night bird");
  await page.waitForSelector("text=Claude agrees.");
  assert.equal(sent.length, 3, "one request to write, two to judge");
  assert.ok(!JSON.stringify(sent).includes("youtube"), "sites are never sent");

  await page.reload(); // The riddle that was never shown opens the next game.
  await page.waitForSelector("text=Claude 4");
  assert.equal(sent.length, 3);
  outOfCredit = true;
  await guess(page, "gong");
  await page.waitForSelector("text=does not count against you");
  await options.reload();
  await options.waitForSelector("text=Your credit balance is too low.");

  const broke = await visit(`chrome-extension://${claude.id}/gate.html`, claude.context);
  await solveBuiltIn(broke);
  await broke.click("#next");
  await broke.waitForSelector("text=/could not write riddles.*Your credit balance is too low/");
  await shoot(broke, "notice");

  await options.click("#claude-forget");
  await options.waitForSelector("#claude-form:visible");
  assert.equal(await options.evaluate(async () => (await chrome.storage.local.get("claudeKey")).claudeKey), undefined);
});

test("plays with Gemini beside a saved Claude key, faked, and keeps both keys private", async () => {
  const KEYS = { claude: "sk-ant-test-key", gemini: "gemini-test-key" };
  const both = await launch(realExtension);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  const replies = {
    riddles: { riddles: ["owl", "bell"].map((answer) => ({ text: `Gemini ${answer.length}\nis my riddle`, answer, accept: [], hint: "Hm." })) },
    correct: { correct: true, comment: "Gemini agrees." },
  };
  const sent = [];
  const reply = (route, status, json) => route.fulfill({ status, json, headers: cors });
  await both.context.route("https://api.anthropic.com/**", (route) =>
    reply(route, 200, { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ correct: true, comment: "" }) }] }));
  await both.context.route("https://generativelanguage.googleapis.com/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return reply(route, 200, {});
    if (request.headers()["x-goog-api-key"] !== KEYS.gemini) return reply(route, 400, { error: { message: "API key not valid." } });
    const body = request.postDataJSON();
    sent.push({ url: request.url(), body });
    const text = JSON.stringify(replies[Object.keys(body.generationConfig.responseJsonSchema.properties)[0]]);
    return reply(route, 200, { candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });
  });

  const options = await visit(`chrome-extension://${both.id}/options.html`, both.context);
  await options.selectOption("#source", "claude");
  await options.fill("#claude-key", KEYS.claude);
  await options.click("#claude-save");
  await options.waitForSelector("text=Claude is on.");
  await options.selectOption("#source", "gemini");
  await options.waitForSelector("#gemini-form:visible");
  if (shots) await options.screenshot({ path: join(shots, "gemini-setup.png"), fullPage: true });
  await options.fill("#gemini-key", "wrong");
  await options.click("#gemini-save");
  await options.waitForSelector("text=Google did not accept that key.");
  await options.fill("#gemini-key", KEYS.gemini);
  await options.click("#gemini-save");
  await options.waitForSelector("text=Gemini is on.");
  const stored = JSON.stringify(await options.evaluate(() => chrome.storage.local.get()));
  assert.ok(stored.includes("geminiKey") && stored.includes("claudeKey"));
  assert.ok(!stored.includes(KEYS.gemini) && !stored.includes(KEYS.claude), "keys are stored encrypted");
  await options.selectOption("#gemini-model", "gemini-3.8-flash");
  await options.waitForSelector("text=That model works.");
  sent.length = 0;

  const page = await visit("https://www.youtube.com/watch?v=secret", both.context);
  await guess(page, "night bird");
  await page.waitForSelector("text=Gemini agrees.");
  await page.click("#next");
  await page.waitForSelector("text=Gemini 3");
  await shoot(page, "gemini-riddle");
  assert.equal(sent.length, 2, "one request to judge, one to write");
  assert.ok(sent.every(({ url }) => url.includes("/gemini-3.8-flash:")));
  assert.ok(!JSON.stringify(sent).includes("youtube"), "sites are never sent");

  await options.click("#gemini-forget");
  await options.waitForSelector("#gemini-form:visible");
  await options.selectOption("#source", "claude");
  await options.waitForSelector("text=Claude is on.");
});
