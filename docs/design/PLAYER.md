# Next design session — Rehearsal Player

Copy this request into a new workspace conversation. For a chat outside the workspace, attach the files listed below.

> Design only SceneReady’s Rehearsal Player. Read AGENTS.md, docs/design/DESIGN.md, DECISIONS.md, SCREENS.md and this brief. Inspect SceneReady-Buttons.html and the approved captures. Use the PRD sections 6.2–6.6 and the rehearsal flowchart for behavior. Preserve the approved Library, Production Overview and picker. Show two high-fidelity visual approaches to the same off-book moment before changing code. Explain how they differ for an actor working one-handed, at large type and with a screen reader. Keep the three-dot reveal concept. Leave the final player direction for Scott to choose.

## Compare the same moment

Use the original [Last Bus sample](../../src/rehearsal/sample.ts), scene 2, Jo, Full Scene. Use the approved blue palette as a temporary test palette for both variants. No Last Bus cover or palette has been approved.

| Moment | What the actor needs |
|---|---|
| Scene opens | Show “You start” and keep Jo’s two opening lines in one turn. |
| Supporting exchange | Sam asks “Can we catch the driver?” Lee asks “Jo, what color was the bag?” In Cue Run omit Sam here. |
| Off book | Keep Lee’s cue legible. Emphasize Jo. Offer a clearly discoverable three-dot control with an accessible name such as “Reveal my line”. No answer text in previews or accessibility labels. |
| Prompt | Reveal “Blue, with a little silver bell on the strap. You can hear it from halfway down the street.” An explicit off-book prompt produces a Called line note after the run. Replaying Lee’s cue does not. |
| Finish | Full Scene includes Lee’s closing line. Cue Run ends after Jo’s response in this sample. Give feedback only after completion. |

## Resolve in review

- Can the actor distinguish the reveal dots from a more-options menu, page dots or a listening indicator? Compare a labeled control and an inline treatment. Decide whether the revealed line stays visible through the turn.
- Keep Replay cue, Pause and Next reachable. Show an explicit recording state only after consent and action. Make manual practice equally usable. Avoid timers and scoring during dialogue.
- Show visible lines, manual scroll with Back to current line, paused line selection, minimized resume and a reduced-motion transition before approving the whole player. Pause audio and capture on interruption or exit.
- Check high contrast on solid dialogue surfaces, focus order and long lines at large text sizes. Record uncertainties for device tests.

Save work in progress under [explorations](explorations/README.md). The existing play() dialog is a placeholder. Extend the [cumulative prototype](../../SceneReady-Buttons.html) after choosing a direction.

## Native player prototype · December 29, 2026

Scott supplied [recorded.html](../../mockups/recorded.html) as the player reference. [Player.tsx](../../src/rehearsal/Player.tsx) offers the Twelfth Night excerpt from the library. Tap the handle to minimize and access Last Bus or imported productions. Its blue cover is temporary. The three dots request a prompt. Showing all lines from options does not count as a prompt.

Record starts one turn. Hands-free starts recording on each actor turn. Keep uninterrupted solo lines together. After speech, show a countdown during the last three seconds of a five-second pause. Advance on a usable transcript and flag an incomplete ending as Dropped for review. Replay uses the prepared Reverb cue or a local system voice. Hands-free is optional per run. See README for prototype limits. Player and report use the selected cover or its palette behind native iOS Liquid Glass controls. Other devices and Reduce Transparency use opaque controls. Runs are in memory. Visual approval, device contrast and text scaling checks, screen reader testing, continuous script scrolling, paused line selection and physical-device audio verification remain open.

### Reviewing a take

Open each note on a script page. Use the supplied line-note key for blue calls, purple paraphrases, pink stumbles, green additions, yellow swaps and red omissions. Use the player backdrop, system type and a gradient score ring. Swipe or use the Script and Transcript tabs to switch wording. The color key describes differences in the transcription. These stay under Needs review until checked. Only actors can label paraphrases and stumbles. Tap marked words to compare the script with the transcript and any correction in a panel below the script. Use the edit menu there to classify just that phrase. Whisper replay is opt-in for the current report only.
