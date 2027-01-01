# SceneReady — Product Requirements Document

**Version:** 0.5 · **Date:** December 29, 2026  
**Owner:** Scott Ruiz Gomez  
**Status:** Working draft for capstone planning

## 1. Product summary

SceneReady is a native-feeling mobile rehearsal partner for actors. It turns a text-based PDF script into an editable, structured script, reads other characters’ lines aloud, records the actor’s response, and shows where the actor matched, changed, or missed their lines. The goal is to let actors rehearse independently and make line practice more accessible through listening, speaking, repetition, and focused review.

The product will be built as an iOS and Android app with React Native and Expo. It will not be a PWA. The app should work for core rehearsal tasks without an account or a constant internet connection. **The project has a $0 operating-cost requirement:** no paid TTS, STT, hosting, or required subscription. Reverb TTS is the primary on-device voice engine. The proof of concept will evaluate its delivery and performance on both platforms.

## 2. Problem and opportunity

Actors commonly depend on another person to read cues, and solo practice often means repeatedly looking down at a script. That adds scheduling friction and can make practice less accessible for actors who benefit from audio, spoken repetition, or reduced visual scanning. Existing general-purpose text-to-speech tools do not organize a script into playable scenes, cue lines, and rehearsal feedback.

SceneReady addresses that specific gap: bring a script, select a scene, hear the other roles, perform your own lines, and get a useful review without needing a scene partner.

## 3. Goals and success measures

### Product goals

1. Let an actor import and prepare a script on a phone.
2. Let an actor rehearse a selected scene with spoken cues and record their lines.
3. Give understandable, nonjudgmental feedback about missed, changed, and correctly delivered words or lines.
4. Support repeat practice of weak sections and preserve rehearsal history locally.
5. Reduce reliance on another person for routine line practice.

### Capstone success measures

- A user can import a supported PDF, correct the extracted text, and create a playable scene.
- A user can run a scene with cue playback, record their own part, and review a comparison report.
- The comparison distinguishes exact matches, likely paraphrases, omissions, and recognition uncertainty in a way users can understand.
- Core rehearsal flows work offline after initial model setup and script import.
- In a small, clearly described user study, participants using SceneReady show a measurable improvement in practice efficiency. The proposal’s 10% faster memorization target remains a hypothesis to test, not a guaranteed outcome.

## 4. Users and primary use cases

**Primary users:** theatre students, actors, and voice performers learning a scripted role.  
**Secondary users:** directors, stage managers, and acting teachers who want to support individual practice.

### Core use cases

- Import a PDF script and review the extracted text.
- Assign character names and organize dialogue into scenes.
- Choose the character the actor is playing and select which other characters provide cues.
- Set cue timing, playback speed, and whether stage directions are read.
- Rehearse while the app plays cues and records the actor’s responses.
- Review a report, replay difficult sections, and practice selected lines again.

## 5. Scope

### MVP — required

- Native iOS and Android app built with Expo / React Native.
- Local script library and rehearsal history.
- Import PDF files with selectable or image-based text and allow users to edit extracted text.
- Recognize printed text in image-based PDF pages on-device, without uploading scripts.
- Basic scene and character parsing with manual correction.
- Account screen with a local profile, editable display name, rehearsal preferences and access to settings. Persist changes across launches without requiring sign-in.
- Cue Run and Full Scene modes with play, pause/stop, replay cue, adjustable cue delay, and playback speed.
- Text-to-speech for cue lines.
- Microphone recording and speech-to-text for the actor’s lines.
- Line-level comparison with transparent categories: matched, changed, omitted, and uncertain.
- Summary report with counts and line-by-line review.
- Targeted practice for missed or changed lines.
- Clear privacy controls and explanation of when audio/text leaves the device.

### Later, only if the MVP is stable

- Cloud sync or online accounts.
- User-created voice profiles and advanced delivery controls.
- Exportable reports.
- Teacher/director collaboration.
- Accent coaching or pronunciation scoring. These are out of scope for MVP because they need separate validation and could unfairly label legitimate accents or performance choices.

## 6. Product requirements

### 6.1 Script import and setup

- The app must allow a user to choose a PDF through the platform file picker.
- Extract selectable PDF text locally. When a page has no embedded text, run on-device OCR and add the recognized text to the editable script with its source page.
- OCR must work offline after installation. Never upload the PDF, page images, or recognized text. Show page progress and let the user review and correct recognition errors before rehearsal.
- Initial cross-platform OCR targets printed Latin-script text. Handwriting, unusual fonts, and complex layouts may need manual correction.
- If no readable text can be extracted or recognized, show a clear message and offer paste or manual correction.
- Extracted script text must be editable before rehearsal.
- The app should identify likely character cues, dialogue, and scene headings, but must let the user correct those results.
- Users must be able to create, rename, reorder, split, and merge scenes and assign lines to characters.
- Preserve a distinction between spoken dialogue and stage directions.

### 6.2 Rehearsal

Choose a script and role, then choose a mode.

- **Cue Run** covers every scene containing the role in script order. Play only the last spoken line before each turn, wait for the actor to respond, then jump straight to the next cue. Skip unrelated dialogue and scenes automatically. If the actor opens a scene, show “You start.” Group consecutive lines by the actor into one turn.
- **Full Scene** plays the selected scene from beginning to end. Read all other characters’ dialogue in order, including exchanges that do not cue the actor. Wait for the actor at each of their turns and continue through the final line.

Both modes leave the actor’s lines for them to perform. Offer manual advance if speech detection stalls. Exclude skipped context from scoring and save the mode and scene range with the report.

- The user can configure cue delay, playback speed, and whether stage directions are spoken.
- The user can pause, stop, repeat the previous cue, and restart a scene.
- Recording requires an explicit user action and a visible recording state.
- If speech recognition is unavailable or uncertain, the app must mark the result uncertain rather than confidently scoring it as wrong.

### 6.3 Feedback and practice

- Show feedback by line and in a scene summary.
- Keep scoring descriptive. Do not claim to measure acting quality, memorization ability, or accent correctness.
- Highlight likely substitutions and omissions while allowing users to mark intentional wording changes as acceptable.
- Let users replay and repeat selected lines or a short range of lines.
- Keep a local history of sessions, date, selected scene, and summary. Do not store raw audio by default after a session is processed.

### 6.4 Accessibility and UX

- Support screen readers, scalable text, high contrast, and large touch targets.
- Do not use color alone to communicate line status.
- Provide clear permission explanations for microphone access.
- Explain that Android OCR may send non-content performance and usage metrics, while PDF pages and recognized text stay on-device.
- Rehearsal controls must remain easy to reach with one hand and provide visible state for playback and recording.
- Support silent-mode behavior intentionally. On iOS, Expo’s native speech module does not produce sound while the device is in silent mode, so the app must disclose this or select an audio configuration that works for rehearsal.

### 6.5 Mobile screen design

**Library.** Borrow the shelf idea from Goodreads. Open on “In rehearsal” with one row per active show. Show cover, title, role, last scene and a Resume button. Preserve the role, mode, voice assignments and place separately for each production, even for two productions of the same script. A second shelf holds archived shows. Let actors switch to a compact list. Borrow Pinterest’s emphasis on cover art for the optional grid, keeping text and reading order consistent.

**Rehearsal.** Adapt the synchronized lyrics view from Apple Music. Keep the current speaker and line in large type with the previous cue above it. Follow actual dialogue turns. A dramatic pause must never scroll past an actor’s turn on a timer. While off book, replace the actor’s text with “Your turn” and a Reveal line action. Hide upcoming answers from visual and screen reader previews. Allow actors to show their lines while learning, independent of mode.

- Cue Run displays one cue and response at a time. Announce scene changes without stopping the run. Show turn count across the production.
- Full Scene scrolls through the complete dialogue. Show scene progress. Scrolling away suspends automatic following and reveals “Back to current line.” Tapping a visible line while paused starts a new attempt there.
- Keep Replay cue, Pause and Next within thumb reach. Minimizing pauses playback and recording. A compact player above Library, Activity and Account returns to the paused scene.

**Visual language.** Use large titles, platform text sizes, native sheets for secondary choices and restrained moss green accents. Reserve translucency for controls over stable backgrounds. Keep script text on a solid surface. Honor reduced motion and transparency preferences.

### 6.6 Line notes in context

Open the report on the annotated script for the selected role. Include production, rehearsal date, mode, scene and source page where available. Start at the first note, with previous and next controls. Keep the cue visible. Show totals and filters in a collapsible key. Activity opens the same report later.

Use the six highlight categories from Westminster’s *Line Notes 3-13.pdf* (legend on PDF page 1, inline examples on PDF page 67). The rules below are proposed app behavior.

| Highlight | Label | When to use it |
| --- | --- | --- |
| Blue | Called line | The actor explicitly asks for a prompt while off book. Replaying a cue does not count. |
| Purple | Paraphrased | The actor confirms that different wording kept the intended meaning. |
| Pink | Stumbled | The actor marks a restart or stumble. Silence alone is insufficient. |
| Green | Added words | Show extra spoken words at their insertion point. |
| Yellow | Swapped words | Show the scripted wording alongside a replacement or reordered phrase. |
| Red | Skipped | Highlight omitted words or an explicitly skipped line. |

Pair every highlight with a readable label. Tap a note to compare “Script” and “Heard,” correct a transcription, reclassify or dismiss the note, or practice the line with its cue. Preserve the original script. Keep uncertain results under “Needs review” and exclude them from error counts. Keep matched lines visible as context. When no notes are flagged, show the number of lines reviewed and any awaiting review.

**Example.** The script reads “I left both keys upstairs.” The transcript reads “I left both keys downstairs.” Highlight only “upstairs” in yellow. Tapping it reveals the replacement and offers “Practice with cue.”

**Acceptance check.** Switch between two shows and resume each at its own turn. Run both modes with answers hidden, request one prompt, then find its blue label in Activity and retry it with the preceding cue. Confirm the same route works with a screen reader and without color.

**Import boundary.** Westminster’s example is a scanned document. Use it as a reporting reference. Generate highlights from structured dialogue and stable line IDs. For the first release, use selectable PDF text or manually entered dialogue. Reading existing marks from scans would require separate work.

## 7. Technical direction

### Proposed starting stack

- **Mobile:** Expo + React Native, TypeScript.
- **Local persistence:** SQLite or an Expo-supported SQLite package for scripts, edits, and session summaries.
- **PDF text extraction:** evaluate an Expo-compatible parser early; retain a manual paste/edit fallback if device PDF extraction is unreliable.
- **Speech recognition:** evaluate platform speech recognition support and Expo-compatible libraries. Keep recognition behind an adapter so the provider can change.
- React Native ExecuTorch runs Reverb TTS locally in an Expo development build. Use a verified offline system voice through `expo-speech` if Reverb is unavailable.
- The MVP requires no backend. All speech processing runs on the phone.

### Reverb and American English voices

Use Reverb for the noncommercial capstone. The model weights carry a CC BY-NC 4.0 license. Include attribution and license information with the app. Revisit licensing before any commercial release.

1. **Prepare voices.** Audition the English presets with dialogue. Their names do not establish an American accent. Aim for two distinct, conversational American English voices. If needed, invite volunteer actors to record 3–10 seconds of clean speech with an exact transcript. Obtain explicit permission for synthetic speech generation and distribution of the resulting profile to pilot users. Keep source recordings out of the app. Never create profiles from rehearsal audio.
2. **Choose voices.** Let actors preview the same short cue for each voice and assign a voice to each supporting character. Label synthetic voices clearly. Use the American English label only after listeners confirm the accent. If no approved profile is available, offer the existing English presets under their original labels.
3. **Prepare the scene.** Show the download size and progress before installing model assets. Generate selected cues locally before rehearsal. Cache audio by line text, voice, speed and model version. Regenerate affected cues after edits. Let users clear audio and remove it when they delete the script.
4. **Recover gracefully.** If storage is insufficient or generation fails, keep the script available. Offer retry or an installed offline voice. If neither works, show text cues and manual advance.

### Proof of concept

On an iPhone and an Android phone, prepare the same scene with two supporting roles. Include short interruptions, questions, names and a longer speech. Ask actors to rate naturalness, accent and how easily they distinguish speakers. Record preparation time, storage use and the delay before each cached cue. Confirm that replay, pause and resume work in airplane mode and that cue playback stops before recording begins.

## 8. Data and privacy

- Scripts may be copyrighted or private. Keep imported scripts on-device by default.
- Do not upload scripts or rehearsal recordings for processing.
- Synthesize cue speech and compare rehearsal audio on-device in the MVP.
- Delete temporary audio after transcription unless the user explicitly chooses to retain it.
- The MVP has no account requirement, cloud sync, or runtime service dependency.

## 9. Constraints and release plan

- The app must be built as a genuine iOS/Android app; a web install/PWA is not an acceptable final product.
- **Operating budget: $0.** No paid TTS/STT provider, hosting service, database service, or subscription may be required to rehearse.
- Expo’s current free EAS plan includes 15 Android and 15 iOS builds, which is likely enough for a capstone workflow if builds are used deliberately.
- App-store distribution has separate enrollment fees: Google Play lists a $25 one-time registration fee; Apple lists $99 per year for its Developer Program. These are release/distribution costs, not app runtime costs. If those fees cannot be covered, use simulator builds for demos and direct Android APK sharing; confirm the iOS testing path with Westminster before promising broad iPhone distribution.
- Distribution method and any department-provided Apple developer account remain open decisions.

## 10. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| PDF formatting makes automatic parsing unreliable | Start with text PDFs, provide a correction screen, and use a small representative script set in the POC. |
| Speech recognition mistakes the actor’s delivery | Show confidence/uncertain states; avoid treating recognition output as ground truth. |
| TTS feels robotic or voices vary by phone | Audition Reverb voices using dialogue on both platforms and check speaker consistency. |
| On-device TTS is too slow or burdensome on older phones | Test on representative iOS and Android devices early; fall back to built-in system TTS without adding a paid service. |
| Scope expands into a general theatre platform | Protect the MVP around import → rehearse → feedback → targeted practice. |
| Native app distribution costs block testers | Decide the delivery path in the POC and ask whether Westminster can provide an Apple team account. |

## 11. Delivery milestones

1. **POC:** Expo development build runs on iOS and Android; test PDF extraction; evaluate Reverb and the offline fallback; test recording/STT; confirm how testers can install the app.
2. **Script foundation:** local library, import/edit flow, character and scene correction.
3. **Rehearsal loop:** role selection, cue playback, recording, pause/replay controls.
4. **Feedback loop:** speech comparison, line-level review, targeted practice, local history.
5. **Hardening and evaluation:** accessibility pass, device testing, bug fixes, and user study against the stated efficiency hypothesis.

The existing proposal’s dates should be refreshed before they are treated as a committed schedule; the dates in that proposal may no longer align with the current capstone calendar.

## 12. Open decisions

1. Which devices will be available for testing, and can Westminster provide an Apple Developer team account?
2. Does the MVP need to support scanned PDFs, or are text-based PDFs enough?
3. Which on-device transcription engine handles the actors’ delivery most reliably?
4. Which Reverb voices pass the American English listening review, and which devices need the offline fallback?
5. What exact user study is feasible within the capstone, and what measure of “faster memorization” can be collected fairly?

## 13. Acceptance criteria for the first complete demo

A tester can install the app on a supported phone, import a text-based script PDF, fix its scene/character structure, select a role, rehearse a scene with cue playback, record their responses, and see a line-by-line comparison plus a short summary. They can replay selected trouble spots. The tester can preview and assign Reverb voices, prepare a scene, then replay it offline without an account or paid request.

For the same script, verify that Cue Run crosses scene boundaries and skips intervening exchanges. Full Scene must keep those exchanges and stop at the selected scene’s end. Reopen the app and confirm that the profile retains edits.

## 14. References

- Expo Speech documentation: https://docs.expo.dev/versions/latest/sdk/speech/
- React Native ExecuTorch on-device TTS: https://docs.swmansion.com/react-native-executorch/docs/extensions/text-to-speech
- [Reverb model and license](https://huggingface.co/software-mansion/Reverb-TTS)
- [Reverb voice preparation](https://github.com/software-mansion-labs/Reverb-TTS/blob/main/docs/usage.md)
- Expo EAS pricing: https://expo.dev/pricing
- Apple Developer Program membership: https://developer.apple.com/programs/whats-included/
- Google Play Console registration: https://support.google.com/googleplay/android-developer/answer/6112435
