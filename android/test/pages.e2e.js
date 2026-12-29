// Plays the Android app's pages in Chromium, with a stand-in for the Kotlin side.
// The files are served the way WebActivity.kt serves them.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { BUILT_IN } from "../../extension/lib/riddles.js";

const HOST = "https://appassets.androidplatform.net";
const folders = ["../app/src/main/web/", "../../extension/"].map((path) => new URL(path, import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let browser;

before(async () => {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
});
after(() => browser.close());

async function serve(path) {
  for (const folder of folders) {
    const file = await readFile(new URL(path, folder), "utf8").catch(() => null);
    if (file === null) continue;
    return path === "gate.html"
      ? file.replace("<head>", `<head><script src="platform.js"></script><script type="module" src="gate-android.js"></script>`)
      : file;
  }
  return null;
}

/** Opens a page of the app. `calls` collects what it asked the phone to do. */
async function open(path, { guarded = [], permissions = { usage: true, overlay: true } } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => assert.fail(error));
  const left = [];
  await context.route("**", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== HOST) {
      left.push(url.href);
      return route.abort();
    }
    const body = await serve(url.pathname.slice(1));
    return body === null ? route.fulfill({ status: 404 }) : route.fulfill({ body, contentType: types[extname(url.pathname)] });
  });
  await page.addInitScript(({ guarded, permissions }) => {
    window.calls = [];
    const record = (name) => (...args) => { window.calls.push([name, ...args]); };
    window.app = {
      apps: () => JSON.stringify([{ id: "com.Example.Video", label: "Video" }, { id: "org.notes", label: "Notes" }]),
      guardedApps: () => JSON.stringify(guarded),
      permissions: () => JSON.stringify(permissions),
      ...Object.fromEntries(["setGuarded", "grantPass", "leave", "askForUsage", "askForOverlay"].map((n) => [n, record(n)])),
    };
  }, { guarded, permissions });
  await page.goto(`${HOST}/${path}`);
  return { page, left, calls: () => page.evaluate(() => window.calls) };
}

const video = { id: "com.Example.Video", label: "Video" };
const GATE = "gate.html#https%3A%2F%2Fcom.Example.Video%2F";

async function answerRight(page) {
  const text = await page.locator("#riddle").textContent();
  await page.fill("#guess", BUILT_IN.find((r) => r.text === text).answer);
  await page.click("#submit");
}

test("three riddles open the app, for as long as the player chose", async () => {
  const { page, left, calls } = await open(GATE, { guarded: [video] });
  await page.waitForSelector("#riddle:visible");
  assert.match(await page.locator("#aside").textContent(), /Old Bracken guards Video\./);
  for (let i = 1; i <= 3; i++) {
    await answerRight(page);
    if (i < 3) await page.click("#next");
  }
  await page.waitForFunction(() => window.calls.length > 0);
  const [[name, until]] = await calls();
  assert.equal(name, "grantPass");
  assert.ok(Math.abs(until - Date.now() - 15 * 60_000) < 5_000);
  await page.waitForTimeout(1_500);
  assert.deepEqual(left, ["https://com.example.video/"]);
});

test("turning back asks the phone to leave, without a pass", async () => {
  const { page, calls } = await open(GATE, { guarded: [video] });
  await page.waitForSelector("#riddle:visible");
  await page.click("#leave");
  assert.deepEqual(await calls(), [["leave"]]);
});

test("a practice round gives no pass and returns to settings", async () => {
  const { page, calls } = await open("settings.html");
  await page.click("text=Play a practice round");
  await page.waitForSelector("#riddle:visible");
  assert.match(await page.locator("#aside").textContent(), /practice round/);
  assert.deepEqual(await calls(), []);
  await page.click("#leave");
  await page.waitForURL(`${HOST}/settings.html`);
});

test("apps can be found and guarded", async () => {
  const { page, calls } = await open("settings.html");
  await page.waitForSelector("#apps li");
  await page.fill("#search", "vid");
  assert.equal(await page.locator("#apps li").count(), 1);
  await page.click("#apps label");
  assert.deepEqual(await calls(), [["setGuarded", '["com.Example.Video"]']]);
  assert.match(await page.locator("#status").textContent(), /guarding 1 app\./);
});

test("asks for each missing permission, and explains usage access first", async () => {
  const { page, calls } = await open("settings.html", { permissions: { usage: false, overlay: true } });
  await page.waitForSelector("#setup:visible");
  assert.ok(!(await page.locator("#need-overlay").isVisible()));
  assert.match(await page.locator("#need-usage").textContent(), /even when Riddle Gate is closed/);
  await page.click("#usage");
  assert.deepEqual(await calls(), [["askForUsage"]]);
});

test("a Claude key is tested, then kept encrypted", async () => {
  const { page } = await open("settings.html");
  const key = "sk-ant-test";
  await page.context().route("https://api.anthropic.com/**", (route) => route.fulfill({
    json: { stop_reason: "end_turn", content: [{ type: "text", text: '{"correct":true,"comment":"Fine."}' }] },
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
  }));
  await page.waitForFunction(() => document.getElementById("ai").textContent !== "Checking...");
  assert.equal(await page.inputValue("#source"), "built-in");
  await page.selectOption("#source", "claude");
  await page.fill("#claude-key", key);
  await page.click("#claude-save");
  await page.waitForSelector("#claude-ready:visible");
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(saved.includes("claudeKey") && !saved.includes(key));
  await page.reload();
  await page.waitForSelector("#claude-ready:visible");
});

test("a Gemini key is tested, then kept encrypted", async () => {
  const { page } = await open("settings.html");
  const key = "gemini-test";
  await page.context().route("https://generativelanguage.googleapis.com/**", (route) => route.fulfill({
    json: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"correct":true,"comment":"Fine."}' }] } }] },
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
  }));
  await page.waitForFunction(() => document.getElementById("ai").textContent !== "Checking...");
  await page.selectOption("#source", "gemini");
  await page.fill("#gemini-key", key);
  await page.click("#gemini-save");
  await page.waitForSelector("#gemini-ready:visible");
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(saved.includes("geminiKey") && !saved.includes(key));
  await page.reload();
  await page.waitForSelector("#gemini-ready:visible");
});
