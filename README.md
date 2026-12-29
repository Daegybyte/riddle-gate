# Riddle Gate

A Chrome and Brave extension that puts a riddle contest between you and distracting websites. Open YouTube, or any site you choose, and Old Bracken the troll blocks the way. Answer three riddles and the site opens for a while. Or turn back and get on with your day.

AI writes new riddles for each game and judges answers typed in your own words. You choose which one:

- **Chrome's built-in AI.** Free and private, because it runs on your own computer. It needs a fairly powerful computer.
- **[Ollama](https://ollama.com)**, a free program that runs AI on your own computer. Use this in Brave, which leaves out Chrome's AI.
- **Claude**, with your own API key, which you pay for.

The game also ships with 24 original riddles, so it works with no AI at all.

## Try it in two minutes

1. Open `chrome://extensions` (`brave://extensions` in Brave) and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Visit youtube.com.

## Turn on the AI

You choose who writes the riddles in the extension's settings.

**Chrome's built-in AI:** if your computer supports it, you will see a button to download it.

**Ollama, for Brave or computers that can't run Chrome's AI:**

1. Install [Ollama](https://ollama.com) and download a model, for example `ollama pull gemma3:4b`.
2. In settings, choose **Ollama**, click **Connect to Ollama**, and allow the permission.
3. Ollama blocks extensions at first. The settings page shows the exact `OLLAMA_ORIGINS` value to set. Restart Ollama and connect again. [How to set it](https://docs.ollama.com/faq).

**Claude:**

1. Make an API key in the [Claude Console](https://platform.claude.com). Anthropic charges for what you use, so make a separate key in a workspace with a [low monthly spending limit](https://support.claude.com/en/articles/9796807-create-and-manage-workspaces-in-the-claude-console).
2. In the extension's settings, choose **Claude**, paste the key, and click **Agree and use Claude**.
3. Pick a model if you like. It starts on Claude Haiku 5.5, which costs the least.

## How it works

```
extension/background.js   notices a guarded site and swaps in the gate
extension/gate.js         draws the game
extension/lib/            game rules, answer matching, site matching (no browser code in game.js)
extension/lib/keeper.js   checks everything the AI writes
extension/lib/source.js      uses the AI chosen in settings
extension/lib/local-ai.js    writes, judges and solves riddles with that AI
extension/lib/chrome-ai.js   calls to Chrome's built-in AI
extension/lib/ollama.js      calls to Ollama
extension/lib/claude.js      calls to Claude
extension/lib/secret.js      encrypts that key
scripts/package.js        zips the extension folder for the Chrome Web Store
```

A few decisions worth knowing:

- **No API key ships with the extension.** Anyone can read an extension's files. Each player adds their own key instead.
- **The player's key is encrypted on disk.** AES-GCM encrypts it, and the encryption key sits in IndexedDB, marked so scripts can't read it out. The extension must still be able to use the key, so this can't stop someone who controls the browser.
- **Turning back costs nothing.** The AI starts writing when the player starts typing, not when the gate opens. Riddles nobody saw are kept for the next game.
- **AI riddles are checked before anyone sees them.** Plain code drops a riddle that contains its own answer, repeats a recent one, or has the wrong shape. Built-in riddles fill any gap.
- **The smaller AIs on your computer have to solve their own riddles.** The AI sees only the riddle text. If it cannot get back to the answer, the riddle is dropped.
- **The first game opens with a built-in riddle,** which gives the AI time to write the rest. The page says so whenever a built-in riddle stands in, and why.
- **Right answers and small typos never go to the AI.** Code accepts them at once. The AI judges every other answer, on built-in riddles too.
- **The AI failing never traps the player.** If the judge cannot be reached, code judges the built-in riddles, and an AI riddle is replaced with no guess lost.

## Tests

The extension needs no build step or installs. The tests need [Node.js](https://nodejs.org) 22 or newer.

```
npm test                             # game rules and AI checks

npm install                          # once, for the browser tests
npx playwright install chromium
npm run test:browser                 # plays the real extension
```

The tests use a stand-in for the AI, so they are free and need no key or model download. They do not measure how good the AI's riddles are.

## Publish an update

There is one version: the `extension` folder is exactly what goes to the store. Raise `version` in `extension/manifest.json`, run `npm run package`, and upload `dist/riddle-gate.zip`. Packaging needs Python 3.

## Privacy

Nothing is ever sent to the developer. The [privacy policy](PRIVACY.md) covers what stays on your computer, what goes to Anthropic if you choose Claude, and the Chrome Web Store's Limited Use rules.

## Limits

- It guards websites in Chrome and Brave on a computer. An Android version is planned.
- A video that is already playing keeps playing when your time runs out. The next one you open is guarded.
- You can always turn the extension off. It is a speed bump, not a lock.

Built with Claude Code.
