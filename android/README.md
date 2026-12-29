# Riddle Gate for Android

Pick the apps that eat your time. When you open one, Old Bracken blocks the way until you answer three riddles. Then the app is yours for a while, and when the time runs out he comes back.

Needs Android 11 or newer.

## One game, two homes

The game is not copied here. The build packs the files in [`../extension`](../extension) into the app, so a change to a riddle, a rule or the look reaches both.

```
extension/                    the game: riddles, rules, answer checking, Claude, Gemini, the gate page

android/app/src/main/web/     what differs on a phone
  platform.js                 stands in for the browser's chrome.* functions
  gate-android.js             small changes to the gate page
  settings.html, settings.js  app picker and permissions

android/app/src/main/kotlin/  what only the phone can do
  WatchService.kt             notices which app is open
  Guard.kt                    decides when the gate opens (no Android code, so easy to test)
  GateActivity.kt             shows the gate over the guarded app
  SettingsActivity.kt         the app's home page
  WebActivity.kt              shows the web pages, from inside the app only
```

## Decisions worth knowing

- **No accessibility service.** Many blockers use one, but it can read everything on the screen. Riddle Gate asks for usage access instead, which only tells it which apps open. The cost is that a guarded app can show for about a second before the gate appears.
- **It checks twice a second, and rests while the screen is off.** Android has no gentler way to say "an app just opened".
- **Turning back goes to the home screen.** So does the back button. Neither uncovers the guarded app.
- **The Phone and Settings apps can't be guarded.** Nobody should need a riddle to make a call or to turn this off.
- **No libraries.** Only Android itself and Kotlin.

## Build and test

You need Java 21 and the Android SDK.

```
cd android
./gradlew assembleDebug          # makes app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest      # when the gate opens
cd .. && npm run test:android    # plays the app's pages in Chromium
```

## Limits

- It guards apps, not websites. Guard your phone's browser app to cover those.
- In split screen, it only notices the app you touched last.
- Chrome's AI and Ollama are for computers. On a phone, choose Claude, Gemini or the built-in riddles.
- Some phones close background apps to save battery. If the gate stops appearing, set Riddle Gate's battery use to unrestricted.
- You can always turn it off. It is a speed bump, not a lock.
