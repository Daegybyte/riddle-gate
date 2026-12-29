# Publish Riddle Gate on the Chrome Web Store

One listing covers both browsers. Brave users install extensions from the Chrome Web Store too.

There is one version of the extension: the `extension` folder. The same folder runs on your computer and goes to the store.

## 1. Try it yourself

People choose who writes the riddles in the settings: Chrome's own AI, Claude with their own key, Ollama, or nobody. I could only test the AIs with stand-ins, so please try each one you want to offer.

1. Unzip `riddle-gate.zip`.
2. In `chrome://extensions`, remove your current copy, then use **Load unpacked** on the new `extension` folder.
3. Open its settings, choose **Claude**, paste an API key, and click **Agree and use Claude**. Use a separate key in a workspace with a low spending limit.
4. Choose **Chrome's built-in AI**. If you see **Download AI riddles**, click it and wait. If it says your computer can't run the AI, you will get the built-in riddles, and so will many users.
5. In Brave, load the same folder at `brave://extensions`. Claude works there too. To test Ollama as well:
   - Install Ollama for Windows from https://ollama.com, then run `ollama pull gemma3:4b`. The model is a download of several gigabytes.
   - In Riddle Gate's settings, choose **Ollama**, click **Connect to Ollama**, and allow the permission.
   - Ollama will block the extension the first time. The settings page shows a value for `OLLAMA_ORIGINS`. In Windows, quit Ollama from the taskbar, search Settings for "environment variables", and choose **Edit environment variables for your account**. Add `OLLAMA_ORIGINS` with that value, start Ollama, and connect again.
   - The value includes the extension's ID. It will be different once you install from the store, so you will need to update it then.
6. Play a few games. The first riddle of your first game is built in, and later ones can come from the AI. The page tells you when a built-in riddle is standing in. If the AI riddles are poor, tell me before you submit.

## 2. Put the project on GitHub

The store needs a public web page for your privacy policy. A public GitHub repository gives you that page and also lets employers see your code.

Upload the contents of the new project folder. Don't use one of the older folders: they can contain a `.env` file with your API key in it. If you have run `npm install` in the new folder, leave out `node_modules` too.

Your privacy policy link will look like `https://github.com/YOUR-NAME/riddle-gate/blob/main/PRIVACY.md`.

## 3. Create your developer account

1. Pick the Google account carefully. Its email can't be changed later. Google suggests one used only for publishing.
2. Turn on 2-Step Verification for it. Google requires this before you publish.
3. Go to https://chrome.google.com/webstore/devconsole, accept the agreement, and pay the one-time fee. Current guides say $5. Google's own page doesn't state the amount, so check it before you pay.

## 4. Upload and fill in the listing

In the project folder, run `npm run package`. It puts the `extension` folder into `dist/riddle-gate.zip`, unchanged. Add a new item in the dashboard and upload that file. Labels in the dashboard may differ a little from the ones here.

**Description**

> Riddle Gate puts a riddle contest between you and the sites that eat your day.
>
> Open YouTube, or any site you choose, and Old Bracken the troll blocks the way. Answer three riddles and he lets you in for a while. Or turn back and get on with your day.
>
> • Guard any site you like
> • Choose how long the gate stays open: 5, 15, 30 or 60 minutes
> • Get a hint after a wrong guess
> • Play 24 original riddles, with no internet needed
> • Turn on optional AI to get new riddles and have answers judged in your own words
>
> Riddle Gate checks the address of each page you open to spot the sites you guard. That happens on your computer. Your browsing is never saved or sent to anyone. There are no accounts, ads or tracking.
>
> The AI is optional, and you choose which one to use. AI riddles can be odd or wrong.
>
> Chrome's built-in AI: free, and runs on your computer. It needs Chrome 138 or newer, 22 GB of free space, and either a graphics card with more than 4 GB of memory or 16 GB of RAM with 4 processor cores.
>
> Claude: works in Chrome and Brave with your own API key from Anthropic, who charge you for what you use. Riddles and your guesses are sent to Anthropic.
>
> Ollama: a separate free program that runs AI on your computer, in Chrome or Brave. It takes some setup, and the settings page guides you.

**Category:** the productivity or workflow option. **Language:** English.

**Images:** the icon is already in the zip. The rest are in the project's `store` folder. Upload the three screenshots, and `promo-440x280.png` as the small promo tile.

## 5. Fill in the privacy section

**Single purpose**

> Riddle Gate helps people avoid distracting websites by making them win a short riddle game before a site they chose will open.

**Why it needs `webNavigation`**

> To notice when the user opens a site on their guard list, so the riddle game can be shown first. Addresses are checked on the device and are not stored or sent.

**Why it needs `storage`**

> To save the user's guarded sites, chosen time limit, current passes, recent riddle answers, unused AI riddles and AI choice on their device. If the user adds their own Claude API key, it is stored encrypted.

**Why it can ask for access to `http://127.0.0.1:11434`**

> Optional. The user is asked only after clicking "Connect to Ollama". The address is the user's own computer, where the Ollama program writes riddles and judges guesses.

**Remote code:** no. All code is in the zip.

**Data use:** select these types:

- Web history or web browsing activity. Google counts checking addresses as handling data even when nothing leaves the computer.
- Authentication information, because people can save a Claude API key.
- If there is a type that covers text people type, select it too. Guesses are sent to Anthropic when someone chooses Claude.

Then read the certification statements. As built, the extension doesn't sell data, use it for anything else, or use it for credit decisions.

**Privacy policy:** your link from step 2.

## 6. Submit

If there is a box for notes to the reviewer, use this:

> Visit youtube.com after installing. The riddle game appears. The built-in riddles and their answers are in lib/riddles.js. No account is needed. The Claude option is optional and uses the user's own Anthropic API key. The settings page says what is sent before the user agrees.

Then submit for review. Google decides whether and when it goes live. If it is rejected, send me the message and I can help fix it.

## Updating it later

1. Change the files in `extension`, then click the reload arrow for Riddle Gate in `chrome://extensions` to try the change.
2. Raise `version` in `extension/manifest.json`. The store needs a higher number each time.
3. Run `npm run package` and upload `dist/riddle-gate.zip` to the same store item.

People who installed it get the update from the store once it is approved.

## Sources

- Account setup: https://developer.chrome.com/docs/webstore/register
- Store rules, including 2-Step Verification: https://developer.chrome.com/docs/webstore/program-policies/policies
- Data that never leaves the computer still counts: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- Images: https://developer.chrome.com/docs/webstore/images
- Fee: https://extensionlaunch.com/blog/chrome-web-store-developer-account
- What Chrome's built-in AI needs: https://developer.chrome.com/docs/ai/get-started
- Extensions in Brave: https://brave.com/learn/using-chrome-extensions-in-brave/
- Ollama settings: https://docs.ollama.com/faq
- Calling Claude from a browser: https://platform.claude.com/docs/en/manage-claude/authentication
