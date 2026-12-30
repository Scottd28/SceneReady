# SceneReady

Local Expo development build for the [v0.5 requirements](docs/SceneReady_PRD_v0.5%281%29.md) and [rehearsal flows](docs/SceneReady_Flowchart.md). The Python prototype in poc/ is historical. The app runs independently of it.

## Reproduce the setup

Use Node 24.12.0 (.nvmrc) and npm. Dependencies are already installed in this workspace. On a fresh checkout run `npm ci`, then `npm run check` for strict TypeScript, Node tests and Expo dependency checks. Node runs the TypeScript planner directly. Expo's version check may need internet.

Expo SDK 58 pairs with React Native 0.88 and React 19.3. See the [SDK compatibility table](https://docs.expo.dev/versions/latest/) and [local builds guide](https://docs.expo.dev/guides/local-app-development/).

1. Start with iPhone. Install full Xcode 26.4 or newer, launch it to complete setup, select its command line tools in Settings → Locations and install CocoaPods. Check `xcodebuild -version` and `pod --version`. Add your Apple ID in Xcode, connect and trust an iPhone running iOS 16.4 or newer, and enable Developer Mode. Run `npm run ios` and select the phone. For signing issues select your Personal Team under Signing & Capabilities for the SceneReady target in Xcode. The bundle ID in app.json is provisional. Personal signing covers local development only.
2. For Android install Android Studio with SDK Platform 37, build tools and platform tools. Set ANDROID_HOME to the SDK location and add its platform-tools directory to PATH. Use a compatible JDK (try the installed JDK 21 via `export JAVA_HOME=$(/usr/libexec/java_home -v 21)`). Enable USB debugging, authorize the computer, verify with `adb devices`, then run `npm run android`.
3. After installation, use `npm start` for TypeScript edits. Metro serves the development bundle. Rebuild for native module or permission changes. Keep native settings in app.json and config plugins because Expo generates ios/ and android/. If changing config, run `npx expo prebuild` before rebuilding. No hosted build service required.

## Follow a rehearsal through the code

- index.ts registers App.tsx. The screen owns temporary selections, position and prompts. Exiting discards the run. No database or recording is active.
- src/rehearsal/sample.ts extends the original Last Bus fixture in memory. Speaker strings identify the fixed sample cast. Imported scripts will need independent stable role IDs.
- src/rehearsal/plan.ts converts ordered scenes into steps without React, timers or audio. Cue Run attaches the last cue to the actor's step. Full Scene emits each supporting line as its own step. Stage directions stay in the source and are silent.
- Try Cue Run as Jo. Expect four turns. Call line on turn three to reveal both opening lines of scene two. Finish to see one blue Called line note. Try Full Scene for the depot and check that Sam and Lee both speak in text and Lee closes. Next never marks a skip. Test with large type and a screen reader to check hidden answers.

## Next experiment

Add one controller for playback and capture, with explicit preparing, playing, awaiting response, paused and finished states. Remove the Android microphone block only when adding consent, permission explanations and interruption handling. Evaluate Reverb through ExecuTorch on hardware before choosing model assets. Keep recognition separate from text comparison. Store future reports in local SQLite and temporary audio in app-private files. Keep private development data under ignored private/.

For each phone record device and OS, build, model version, preparation time, storage, playback delay, transcription errors and premature advances. Test replay, pause and manual advancement. Repeat with a locally bundled build in airplane mode with Metro disconnected. A successful JavaScript export alone verifies none of these device results.
