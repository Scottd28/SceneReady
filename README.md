# SceneReady

Local Expo development build for the [v0.5 requirements](docs/SceneReady_PRD_v0.5%281%29.md) and [rehearsal flows](docs/SceneReady_Flowchart.md). The Python prototype in poc/ is historical. The app runs independently of it.

## Reproduce the setup

Use Node 24.12.0 (.nvmrc) and npm. Dependencies are already installed in this workspace. On a fresh checkout run `npm ci`, then `npm run check` for strict TypeScript, Node tests and Expo dependency checks. Node runs the TypeScript planner directly. Expo's version check may need internet.

Expo SDK 58 pairs with React Native 0.88 and React 19.3. See the [SDK compatibility table](https://docs.expo.dev/versions/latest/) and [local builds guide](https://docs.expo.dev/guides/local-app-development/).

1. Start with iPhone. Install full Xcode 26.4 or newer, launch it to complete setup, select its command line tools in Settings → Locations and install CocoaPods. Check `xcodebuild -version` and `pod --version`. Add your Apple ID in Xcode, connect and trust an iPhone running iOS 16.4 or newer, and enable Developer Mode. Run `npm run ios` and select the phone. For signing issues select your Personal Team under Signing & Capabilities for the SceneReady target in Xcode. The bundle ID in app.json is provisional. Personal signing covers local development only.
2. For Android install Android Studio with SDK Platform 37, build tools and platform tools. Set ANDROID_HOME to the SDK location and add its platform-tools directory to PATH. Use a compatible JDK (try the installed JDK 21 via `export JAVA_HOME=$(/usr/libexec/java_home -v 21)`). Enable USB debugging, authorize the computer, verify with `adb devices`, then run `npm run android`.
3. After installation, use `npm start` for TypeScript edits. Metro serves the development bundle. Rebuild for native module or permission changes. Keep native settings in app.json and config plugins because Expo generates ios/ and android/. If changing config, run `npx expo prebuild` before rebuilding. No hosted build service required.

## Follow a rehearsal through the code

- index.ts registers App.tsx. The screen owns temporary selections, position and prompts. Exiting discards the run. Imported productions persist locally in SQLite. Optional turn transcription runs on supported devices.
- src/rehearsal/sample.ts extends the original Last Bus fixture in memory. Speaker strings identify the fixed sample cast. Imported scripts will need independent stable role IDs.
- src/rehearsal/plan.ts converts ordered scenes into steps without React, timers or audio. Cue Run attaches the last cue to the actor's step. Full Scene emits each supporting line as its own step. Stage directions stay in the source and are silent.
- Try Cue Run as Jo. Expect four turns. Call line on turn three to reveal both opening lines of scene two. Finish to see one blue Called line note. Try Full Scene for the depot and check that Sam and Lee both speak in text and Lee closes. Next never marks a skip. Test with large type and a screen reader to check hidden answers.

## Next experiment

Evaluate Reverb through ExecuTorch on hardware before choosing model assets. Keep recognition separate from text comparison. Store future reports in local SQLite and temporary audio in app-private files. Keep private development data under ignored private/.

For each phone record device and OS, build, model version, preparation time, storage, playback delay, transcription errors and premature advances. Test replay, pause and manual advancement. Repeat with a locally bundled build in airplane mode with Metro disconnected. A successful JavaScript export alone verifies none of these device results.

## Import and rehearse

Rebuild the development client after installing dependencies. The library uses Expo SQLite, Expo Document Picker, Expo Glass Effect and the local ScriptReader module. Choose Import script and paste dialogue or select a PDF. Embedded text is extracted locally; image-only pages use Apple Vision on iOS and bundled Google ML Kit Latin text recognition on Android. OCR runs on-device, reports page progress and works offline; review the editable result for errors, especially with handwriting or multi-column pages. The Android OCR model adds about 4 MiB per supported architecture. ML Kit does not send PDF contents or recognized text to Google, but its [terms and privacy notes](https://developers.google.com/ml-kit/terms) say non-content performance and usage metrics may be sent.

Use Scene 1 headings, one speech per line with a speaker name and colon, and bracketed directions. Check the parsed preview for missing or misidentified lines, especially with multi-column PDFs. Return to the source to make corrections before choosing one or more roles and saving. The library offers Cue Run and Full Scene for each imported production. Only the active run is held in memory.

## Cast

Open Cast on a production to change your roles or assign supporting voices. Check every part you play, then save. New runs include scenes for any selected role. A character change between your own lines shows “Switch roles” without repeating your previous answer. A paused run retains its original plan. Cast selections and voice assignments persist per production in SQLite. Existing single-role imports load as a selection of one.

Expo Audio plays the four supplied preview clips and generated Reverb cues. During npm install, scripts/prepare-cast.mjs extracts them from the local mockups/cast.html into ignored assets. Without that file, the chooser still works and preview controls are omitted. To restore previews after adding the local mockup, run `npm run postinstall` and restart Metro. Rebuild the development client for Expo Audio. No microphone is required.

## Rehearsal Setup

Open Rehearsal Setup from a production. Full Scene lists scenes that include any of your roles. Cue Run includes all matching scenes once, in script order. Saving roles also updates Cast. Starting a run saves the mode, last eligible scene, line visibility, stage direction preference and cue timing for that production.

Play Sample uses the first supporting character’s local preview clip when available. Voice speed and delay also apply to rehearsal cues. Rehearsal advances manually. Full Scene can display stage directions as separate steps. Cue Run skips them.

## Activity

Finish a rehearsal to save its report on this device. Activity shows the last seven local calendar days, with older reports below. Tap a day to filter, or use the arrows to browse earlier weeks. Search by title, role or scene. Filters combine production, mode and note type. Line notes in the library opens Activity for that production.

Completed rehearsals and revised notes persist in the local SQLite database. Reports keep the original dialogue and cue for targeted practice. Prompt totals stay independent of note edits. The standalone sample report is excluded. Only the current paused run can be resumed, and it stays in memory.

## Account

Account → Edit lets you change your display name and choose, crop, replace or remove a profile picture. Save profile commits the changes. Initials appear without a picture. Preferences live in SQLite and the selected photo is copied to app-private storage. Removing it leaves the original in your photo library.

Rehearsal defaults apply to productions without saved settings. Reduce motion disables sheet transitions and the animated report ring. Reduce transparency uses opaque player and report controls. Offline voices and Privacy & storage show the capabilities of this build.

Rebuild the development client for Expo Image Picker and Expo File System. For an existing generated project, run `npx expo prebuild` before the native build to apply photo picker configuration.

### Scanned scripts and solo practice

Rebuild the development client for the native PDF reader. Pick an inclusive PDF page range before choosing a file. For scanned books, enable Two facing pages per scan to recognize each half separately, left first. Select Solo text for unlabeled monologues. The local parser looks for numbered sections across scans, estimates the sequence of printed page numbers and flags gaps. Without section headings, solo practice falls back to PDF pages. Edit source or change format restores the original OCR for correction. Turn off automatic cleanup there to retain publication material. Review the extracted text for headers, OCR errors and stage directions before saving. Reparsing replaces draft line edits. Existing library entries stay unchanged.

Uninterrupted dialogue by the same actor is one turn per scene. Read-aloud directions and intervening cues still break turns. Older reports retain their original passage boundaries.

Line Notes shows the script and automatic transcript together. Verify either version or enter your wording. The phrase review counts unresolved differences separately from transcription errors and confirmed wording changes.

### Offline manual recording

If system recognition fails, use Download Whisper in the player or in the voice and advancement sheet. The player offers Whisper Tiny English (179 MiB). Setup also offers Whisper Base English (259 MiB), which takes priority when installed. Both use the ExecuTorch 1.0.0 catalog and FSMN voice detection. Remove both packs to return to system recognition. The download requires a connection. Processing uses local files only.

Whisper captures audio in memory. A five-second pause after speech starts transcription. Finish turn starts it immediately. Audio is discarded by default. With Whisper installed, enable Replay my takes in report in the voice sheet before starting to hear the latest take for a flagged turn. Audio is held in memory for that run, with a temporary cache file during review. Closing the report or starting another run clears the takes. History stores no audio. Pause or cancel to discard a pending recording.

### Reverb and hands-free rehearsal

Start now with system voice bypasses Reverb generation for one rehearsal. Regular Start prepares each distinct spoken cue once per voice and reuses it for repeats and replays. Solo practice with stage directions off requires no cue synthesis.

Use a development build. Run `npm install`, rebuild with `npm run ios` or `npm run android`, and start Metro with `npm start -- --clear` after installing Worklets. ExecuTorch 1.0 requires iOS 17. Existing native projects must use that deployment target and sync the speech permissions from app.json.

Open the voice selector above Start in Rehearsal Setup. Download Reverb once (about 404 MiB, plus cached cues). Remove it from the same sheet. The CPU model prepares supporting lines before the run. Cache keys include wording, voice, speed and model version. Download telemetry is disabled. The two installed English presets alternate with Cast selections. The Cast samples are illustrative. Missing audio falls back to system speech or manual text cues. Check volume and silent mode.

[Software Mansion Reverb TTS](https://huggingface.co/software-mansion/Reverb-TTS) weights are licensed [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Noncommercial capstone use only. This build uses the XNNPACK backbone, decoder, tokenizer and preset voices. No voice cloning.

Follow cues plays the supporting exchanges. Tap Record for one response or enable Hands-free in Setup to listen on each turn. The system recognizer can advance on a complete match. Both recognizers finalize after five seconds of quiet following speech. A usable transcript advances the scene, with a reviewable Dropped note for an incomplete ending. Initial silence and failed transcription never count as a drop. Use Next to move on manually.

Try Last Bus as Jo in scene 2. Full Scene opens with two grouped lines, then Sam and Lee speak in order. Cue Run plays only Lee before Jo’s next turn. A report compares transcribed turns after normalization of case, spacing and punctuation. Repeated turns are separate attempts. Unrecorded turns are excluded from the match fraction. Prompts and visible answers exclude an attempt from unaided matches. Speech differences stay ungraded for review. Reports retain text locally without recording files.

Simulator check: iPhone 17e, iOS 27.3. Two original cues synthesized to local 24 kHz PCM and advanced through both playback callbacks. Live microphone recognition, physical-device and airplane-mode behavior and Android builds remain unverified.
