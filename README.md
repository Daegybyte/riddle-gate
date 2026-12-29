# Riddle Gate

Riddle Gate puts a riddle contest between you and the things that eat your time. Open YouTube, or
anything else you choose, and Old Bracken the troll blocks the way. Answer three riddles and it
opens for a while. Or turn back and get on with your day.

It comes in two forms that share one game:

- **A Chrome and Brave extension** that guards websites.
- **An Android app** that guards whole apps.

![Old Bracken blocks YouTube with a riddle](store/screenshot-1-gate.png)

AI writes new riddles for each game and judges answers typed in your own words. You choose which
one:

- **Chrome's built-in AI**, in the extension. Free and private, because it runs on your own
  computer. It needs a fairly powerful computer.
- **[Ollama](https://ollama.com)**, a free program that runs AI on your own computer, in the
  extension. Use this in Brave, which leaves out Chrome's AI.
- **Claude**, in the extension or the Android app, with your own API key, which you pay for.
- **Gemini**, in the extension or the Android app, with your own API key. Google has a free plan with
  limits.

The game also ships with 24 original riddles, so it works with no AI at all.

## Try the extension in two minutes

1. Open `chrome://extensions` (`brave://extensions` in Brave) and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Visit youtube.com.

## Try the Android app

It needs Android 11 or newer. A virtual phone in Android Studio works too.

1. Download the `.apk` file from the
   [Releases page](https://github.com/Daegybyte/riddle-gate/releases). It is under **Riddle Gate for
   Android**.
2. Open the file on the phone and allow the install. On a virtual phone, drag the file onto its
   screen.
3. Open Riddle Gate and turn on the two permissions it asks for. If a switch is greyed out, open
   Android's settings, then **Apps**, then **Riddle Gate**. Tap the three dots and choose **Allow
   restricted settings**.
4. Pick an app to guard, then open it.

**What has been checked:** the app installs and runs on a virtual Android 17 phone, and on a virtual
Android 16 phone the gate opened in front of another app.

## Turn on the AI

You choose who writes the riddles in the settings. The Android app offers Claude, Gemini or the built-in
riddles.

**Chrome's built-in AI:** if your computer supports it, you will see a button to download it.

**Ollama, for Brave or computers that can't run Chrome's AI:**

1. Install [Ollama](https://ollama.com) and download a model, for example `ollama pull gemma3:4b`.
2. In settings, choose **Ollama**, click **Connect to Ollama**, and allow the permission.
3. Ollama blocks extensions at first. The settings page shows the exact `OLLAMA_ORIGINS` value to
   set. Restart Ollama and connect again. [How to set it](https://docs.ollama.com/faq).

**Claude:**

1. Make an API key in the [Claude Console](https://platform.claude.com). Anthropic charges for what
   you use, so make a separate key in a workspace with a
   [low monthly spending limit](https://support.claude.com/en/articles/9796807-create-and-manage-workspaces-in-the-claude-console).
2. In the settings, choose **Claude**, paste the key, and press **Agree and use Claude**.
3. Pick a model if you like. It starts on Claude Haiku 5.5, which costs the least.

**Gemini:**

1. Make an API key in [Google AI Studio](https://aistudio.google.com/apikey). You must be 18 or older.
2. In the settings, choose **Gemini**, paste the key, and press **Agree and use Gemini**.
3. On the free plan, Google can use your riddles and guesses to improve its products, so don't type anything private. If you turn on billing, set a [low monthly spend cap](https://ai.google.dev/gemini-api/docs/billing). In the European Economic Area, Switzerland and the UK, Google's terms call for a key with billing turned on.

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
extension/lib/gemini.js      calls to Gemini
extension/lib/own-key.js     tests and saves the player's own Claude or Gemini key
extension/lib/secret.js      encrypts that key
scripts/package.js        zips the extension folder for the Chrome Web Store
android/                  the Android app, which packs in the game files above
```

The Android app is a small Kotlin app that notices which app is open and shows the gate in front of
it. The gate itself is the extension's own page and game code, packed in when the app is built, so a
new riddle or rule only has to be written once. The [Android README](android/README.md) explains the
phone side.

A few decisions worth knowing:

- **No API key ships with the extension or the app.** Anyone can read their files. Each player adds
  their own key instead.
- **The player's key is encrypted on disk.** AES-GCM encrypts it, and the encryption key sits in
  IndexedDB, marked so scripts can't read it out. Riddle Gate must still be able to use the key, so
  this can't stop someone who controls the browser or phone.
- **The Android app does not use an accessibility service.** Many app blockers do, but it can read
  everything on the screen. Riddle Gate asks for usage access, which only tells it which apps are
  used.
- **Turning back costs nothing.** The AI starts writing when the player starts typing, not when the
  gate opens. Riddles nobody saw are kept for the next game.
- **AI riddles are checked before anyone sees them.** Plain code drops a riddle that contains its
  own answer, repeats a recent one, or has the wrong shape. Built-in riddles fill any gap.
- **The smaller AIs on your computer have to solve their own riddles.** The AI sees only the riddle
  text. If it cannot get back to the answer, the riddle is dropped.
- **The first game opens with a built-in riddle,** which gives the AI time to write the rest. The
  page says so whenever a built-in riddle stands in, and why.
- **Right answers and small typos never go to the AI.** Code accepts them at once. The AI judges
  every other answer, on built-in riddles too.
- **The AI failing never traps the player.** If the judge cannot be reached, code judges the
  built-in riddles, and an AI riddle is replaced with no guess lost.

## Tests

The extension needs no build step or installs. The tests need [Node.js](https://nodejs.org) 22 or
newer.

```
npm test                             # game rules and AI checks

npm install                          # once, for the browser tests
npx playwright install chromium
npm run test:browser                 # plays the real extension
npm run test:android                 # plays the Android app's pages in Chromium
```

The [Android README](android/README.md) covers building the app and testing its Kotlin code.

The tests use a stand-in for the AI, so they are free and need no key or model download. They do not
measure how good the AI's riddles are.

## Publish an update

The `extension` folder is exactly what goes to the Chrome Web Store. Raise `version` in
`extension/manifest.json`, run `npm run package`, and upload `dist/riddle-gate.zip`. Packaging needs
Python 3.

## Privacy

Nothing is ever sent to the developer. The [privacy policy](PRIVACY.md) covers the extension and the
Android app: what stays on your device, what goes to Anthropic or Google if you choose Claude or Gemini, and the Chrome
Web Store's Limited Use rules.

## Limits

- The extension guards websites in Chrome and Brave on a computer. The Android app guards apps, not
  websites, so guard your phone's browser to cover those.
- In the browser, a video that is already playing keeps playing when your time runs out. The next
  one you open is guarded.
- On Android, a guarded app can show for about a second before the gate appears.
- You can always turn Riddle Gate off. It is a speed bump, not a lock.

Built with Claude Code.
