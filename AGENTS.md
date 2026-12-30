# SceneReady

SceneReady is Scott Ruiz Gomez’s computer science capstone at Westminster University. It helps actors learn lines independently through spoken cues, repetition and stage-manager-style line notes. Accessibility for disabled theatre practitioners is a core product goal. Protect the actor’s concentration and let them finish a scene before giving feedback.

## Before changing the project

- Read [the PRD](docs/SceneReady_PRD_v0.5%281%29.md) and [the navigation and rehearsal flows](docs/SceneReady_Flowchart.md) for the relevant feature. If a newer approved revision exists, use it. Treat the diagrams as navigation guidance. A node can be a sheet, control or state within a screen.
- For design work read [the design guide](docs/design/DESIGN.md), [decisions](docs/design/DECISIONS.md) and [screen inventory](docs/design/SCREENS.md). Keep [SceneReady-Buttons.html](SceneReady-Buttons.html) as the single cumulative prototype. Approved scope is recorded per screen. The [Rehearsal Player](docs/design/PLAYER.md) remains open.
- Inspect the working tree, existing code, package manifest, lockfile and native configuration first. Preserve the author’s work. Keep changes scoped to the request. If the repo only has docs, scaffold in place without overwriting them or creating a second project root.
- Honor Scott’s latest explicit decisions. The original proposal’s PWA, hosted backend and Kokoro plans have been superseded. The early HTML wireframe was not an approved visual design.
- Explain significant tradeoffs concisely. For navigation proposals, use a compact Mermaid flowchart. Keep documentation aligned when behavior changes.

## Nonnegotiable constraints

- Build a native iOS and Android app with Expo, React Native and TypeScript. Use an Expo development build for custom native modules. Expo Go alone cannot validate the voice stack.
- Operating budget is **$0**. No paid APIs, billing accounts, cloud inference, subscriptions, required server or expiring trial dependency. Prefer local builds. Keep distribution separate from development. A free local iPhone build does not establish a distribution path for classmates.
- After setup and model downloads, core rehearsal, transcription, reports and history must work offline. Keep scripts, recordings, transcripts and voice profiles on the device. Never silently switch to network speech services. Avoid sensitive logs and analytics.
- Explain microphone use at the point of need. Start capture only after explicit user action, show its state, and stop on pause, minimize, interruption or exit. Delete temporary recordings after processing by default. Keep rehearsal usable without microphone access through manual advancement.
- Keep private scripts, real rehearsal data, voice samples, model binaries, generated audio and credentials out of Git. Use original short dialogue for fixtures.

## First milestone when starting from scratch

Build a small vertical slice before expanding the UI. Use two short scenes, one actor role and two supporting roles. Include an opening line for the actor, consecutive actor lines and an exchange between supporting characters.

1. Run a local development build on a physical phone. Start with Scott’s iPhone if available, then check Android.
2. Generate a supporting cue locally, play it, stop playback, capture the actor’s response and advance to the next cue. Provide manual Next from day one.
3. Exercise both modes with the same dialogue. Produce one reviewable line note. Repeat offline after setup.
4. Record device, model version, preparation time, storage use, delay before playback, transcription errors and premature advances. Clearly separate simulated behavior from physical-device results.

The offline speech recognizer, end-of-turn strategy, PDF parser and free tester distribution path are **open decisions**. Evaluate compatibility, licensing, resource use and offline behavior before committing. Never present a planned capability as verified.

## Engineering conventions

- Follow existing tooling and folder conventions. For new code prefer strict TypeScript, small components and typed domain functions. Keep navigation and rendering separate from rehearsal sequencing, audio, transcription, comparison and persistence.
- Use SQLite for local structured data and app-private files for audio. Use stable IDs for productions, scenes, roles, lines, attempts and notes. Preserve script order, source page where available and the wording used for each historical attempt. Use migrations that preserve user data.
- Give each production independent role selections, voice assignments, settings, progress and resume position, even when two productions share a script.
- Keep one owner for playback and recording. Model preparing, playing, awaiting response, paused and finished states explicitly. Cancel stale callbacks when replaying, skipping, restarting or leaving. Never transcribe the app’s own cue as the actor.
- Keep text comparison deterministic and separate from recognition. Preserve original wording for display. Handle unavailable or unreliable recognition explicitly. Silence alone is insufficient evidence of a finished turn, missed line or stumble.
- Before adding a dependency, check the installed Expo and React Native versions, native build requirements, device support and license. Avoid large unrelated upgrades and unnecessary frameworks.

## Voice and script preparation

- Use Reverb TTS through React Native ExecuTorch as the primary candidate. Its weights carry CC BY-NC 4.0 terms. Include attribution and license information. Revisit before commercial use.
- Aim for two distinct conversational American English voices. Audition presets before labeling accents. For volunteer profiles, obtain explicit consent for synthesis and pilot distribution. Use 3–10 seconds of clean speech with an accurate transcript. Never derive voices from rehearsal recordings.
- Show download size, progress, retries and storage controls. Generate selected cues before rehearsal. Cache by text, voice, speed and model version. Regenerate affected cues after edits and clear associated files when deleting a production.
- Offer a verified offline system voice through `expo-speech` when Reverb fails. Account for iPhone silent mode. If no offline voice works, offer text cues and manual advancement.
- Import selectable-text PDFs through the native file picker. Offer paste and manual correction for failed extraction or scans. Preserve stage directions separately. Let actors correct speakers, edit dialogue, split, merge and reorder scenes before rehearsal. OCR is deferred.

## Rehearsal contract

| Mode | What the actor experiences |
| --- | --- |
| Cue Run | Move through every scene containing the selected role in script order. Play only the last spoken cue immediately before each actor turn. Skip unrelated exchanges. Group consecutive actor lines. If the actor opens a scene, show “You start.” Never borrow a cue from the preceding scene. |
| Full Scene | Run one selected scene from beginning to end. Play every other role’s dialogue, including exchanges between supporting characters and any closing dialogue after the actor’s final turn. Wait for the actor at their turns. |

Both modes support hidden or visible lines, adjustable pace and cue delay, optional stage directions, replay, pause, restart, prompts and manual advancement. Keep hidden answers out of screen reader previews. Never score dialogue omitted by the selected mode. Store mode and scene range with each session.

## Screens and interaction

- **Library** opens to active productions. Use Goodreads-inspired shelves, covers, role, last scene and Resume. Include archived shows and a compact list. Pinterest informs optional cover browsing only.
- **Script overview** connects the editor, cast and voice previews, progress and rehearsal setup. Keep role, mode, applicable scene selection and audio preparation clear.
- **Rehearsal** follows Apple Music’s synchronized lyrics pattern. Emphasize the current speaker and line. Keep the previous cue readable. Follow dialogue turns, accommodate dramatic pauses and avoid fixed timers. Manual scrolling suspends following until “Back to current line.” While paused, selecting a line starts a new attempt. Minimizing pauses the session and leaves a compact resume player.
- **Activity** opens practice history, progress by production and prior reports. **Account** includes an editable local profile and accessibility, audio, storage, privacy and appearance settings. No sign-in required.
- Use platform conventions, large titles, scalable type, restrained moss green accents and native sheets. Keep dialogue on a solid, high-contrast surface. Reserve glass effects for controls where legibility holds. Support reduced motion, reduced transparency, screen readers, large touch targets and one-handed operation.

## Westminster line notes

Open the report on the annotated script at the first flagged passage. Include the production, date, mode, scene, source page when known and preceding cue. Highlight only affected words. Pair color with text, provide filters and previous/next controls, and keep matched dialogue visible for context.

| Label | Color | Interpretation |
| --- | --- | --- |
| Called line | Blue | Actor requested an off-book prompt. Cue replay does not count. |
| Paraphrased | Purple | Actor confirms a change in wording preserved meaning. |
| Stumbled | Pink | Actor marks a stumble or restart. |
| Added words | Green | Display extra words at the insertion point. |
| Swapped words | Yellow | Show replacements or reordered words. |
| Skipped | Red | Omitted text or explicitly skipped line. |

Show Script and Heard side by side or stacked at larger text sizes. Allow correction, dismissal, reclassification and targeted practice with the original cue. Preserve the source text. Keep uncertain results under Needs review and exclude them from error counts. Never grade accent, acting quality or disability.

## Completion and evaluation

Use the repo’s existing checks when requested. For changes involving speech, distinguish device observations from simulator or mock results. Report what changed, what was verified and what remains unresolved. Include any required native rebuild or migration steps.

The study hypothesis is 10% faster memorization. Treat it as a research question. Keep practice duration, attempts, prompts and line accuracy interpretable. Agree on the study protocol with the faculty advisor before collecting participant data. Defer cloud sync, shared accounts, accent coaching and collaboration until the core rehearsal loop is reliable.
