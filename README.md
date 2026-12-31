# SceneReady

Local Expo development build for the [v0.5 requirements](docs/SceneReady_PRD_v0.5%281%29.md) and [rehearsal flows](docs/SceneReady_Flowchart.md). The Python prototype in poc/ is historical. The app runs independently of it.

## Reproduce the setup

Use Node 24.12.0 (.nvmrc) and npm. Dependencies are already installed in this workspace. On a fresh checkout run `npm ci`, then `npm run check` for strict TypeScript, Node tests and Expo dependency checks. Node runs the TypeScript planner directly. Expo's version check may need internet.

Expo SDK 58 pairs with React Native 0.88 and React 19.3. See the [SDK compatibility table](https://docs.expo.dev/versions/latest/) and [local builds guide](https://docs.expo.dev/guides/local-app-development/).

1. Start with iPhone. Install full Xcode 26.4 or newer, launch it to complete setup, select its command line tools in Settings → Locations and install CocoaPods. Check `xcodebuild -version` and `pod --version`. Add your Apple ID in Xcode, connect and trust an iPhone running iOS 16.4 or newer, and enable Developer Mode. Run `npm run ios` and select the phone. For signing issues select your Personal Team under Signing & Capabilities for the SceneReady target in Xcode. The bundle ID in app.json is provisional. Personal signing covers local development only.
2. For Android install Android Studio with SDK Platform 37, build tools and platform tools. Set ANDROID_HOME to the SDK location and add its platform-tools directory to PATH. Use a compatible JDK (try the installed JDK 21 via `export JAVA_HOME=$(/usr/libexec/java_home -v 21)`). Enable USB debugging, authorize the computer, verify with `adb devices`, then run `npm run android`.
3. After installation, use `npm start` for TypeScript edits. Metro serves the development bundle. Rebuild for native module or permission changes. Keep native settings in app.json and config plugins because Expo generates ios/ and android/. If changing config, run `npx expo prebuild` before rebuilding. No hosted build service required.

## Follow a rehearsal through the code

- index.ts registers App.tsx. The screen owns temporary selections, position and prompts. Exiting discards the run. Imported productions persist locally in SQLite. Recording is simulated.
- src/rehearsal/sample.ts extends the original Last Bus fixture in memory. Speaker strings identify the fixed sample cast. Imported scripts will need independent stable role IDs.
- src/rehearsal/plan.ts converts ordered scenes into steps without React, timers or audio. Cue Run attaches the last cue to the actor's step. Full Scene emits each supporting line as its own step. Stage directions stay in the source and are silent.
- Try Cue Run as Jo. Expect four turns. Call line on turn three to reveal both opening lines of scene two. Finish to see one blue Called line note. Try Full Scene for the depot and check that Sam and Lee both speak in text and Lee closes. Next never marks a skip. Test with large type and a screen reader to check hidden answers.

## Next experiment

Add one controller for playback and capture, with explicit preparing, playing, awaiting response, paused and finished states. Remove the Android microphone block only when adding consent, permission explanations and interruption handling. Evaluate Reverb through ExecuTorch on hardware before choosing model assets. Keep recognition separate from text comparison. Store future reports in local SQLite and temporary audio in app-private files. Keep private development data under ignored private/.

For each phone record device and OS, build, model version, preparation time, storage, playback delay, transcription errors and premature advances. Test replay, pause and manual advancement. Repeat with a locally bundled build in airplane mode with Metro disconnected. A successful JavaScript export alone verifies none of these device results.

## Import and rehearse

Rebuild the development client after installing dependencies. The library uses Expo SQLite, Expo Document Picker, Expo Glass Effect and the local ScriptReader module. Choose Import script and paste dialogue or select a text PDF. Extraction uses PDFKit on iOS and PdfRenderer on Android 15 and later. Older Android versions support paste. Scans need manual text entry.

Use Scene 1 headings, one speech per line with a speaker name and colon, and bracketed directions. Check the parsed preview for missing or misidentified lines, especially with multi-column PDFs. Return to the source to make corrections before choosing one or more roles and saving. The library offers Cue Run and Full Scene for each imported production. Only the active run is held in memory.

## Cast

Open Cast on a production to change your roles or assign supporting voices. Check every part you play, then save. New runs include scenes for any selected role. A character change between your own lines shows “Switch roles” without repeating your previous answer. A paused run retains its original plan. Cast selections and voice assignments persist per production in SQLite. Existing single-role imports load as a selection of one.

Expo Audio plays the four supplied preview clips only. During npm install, scripts/prepare-cast.mjs extracts them from the local mockups/cast.html into ignored assets. Without that file, the chooser still works and preview controls are omitted. To restore previews after adding the local mockup, run `npm run postinstall` and restart Metro. Rebuild the development client for Expo Audio. No microphone is required.

## Rehearsal Setup

Open Rehearsal Setup from a production. Full Scene lists scenes that include any of your roles. Cue Run includes all matching scenes once, in script order. Saving roles also updates Cast. Starting a run saves the mode, last eligible scene, line visibility, stage direction preference and cue timing for that production.

Play Sample uses the first supporting character’s local preview clip when available. Voice speed and cue delay affect the sample only. Rehearsal uses manual advancement with the microphone off. Full Scene can display stage directions as separate steps. Cue Run skips them.

## Activity

Finish a rehearsal to save its report on this device. Activity shows the last seven local calendar days, with older reports below. Tap a day to filter, or use the arrows to browse earlier weeks. Search by title, role or scene. Filters combine production, mode and note type. Line notes in the library opens Activity for that production.

Completed rehearsals and revised notes persist in the local SQLite database. Reports keep the original dialogue and cue for targeted practice. Prompt totals stay independent of note edits. The standalone sample report is excluded. Only the current paused run can be resumed, and it stays in memory.

## Account

Account → Edit lets you change your display name and choose, crop, replace or remove a profile picture. Save profile commits the changes. Initials appear without a picture. Preferences live in SQLite and the selected photo is copied to app-private storage. Removing it leaves the original in your photo library.

Rehearsal defaults apply to productions without saved settings. Reduce motion disables sheet transitions and the animated report ring. Reduce transparency uses opaque player and report controls. Offline voices and Privacy & storage show the capabilities of this build.

Rebuild the development client for Expo Image Picker and Expo File System. For an existing generated project, run `npx expo prebuild` before the native build to apply photo picker configuration.
