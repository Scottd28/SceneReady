# Screen inventory

[Design guide](DESIGN.md) · [Decisions](DECISIONS.md) · [Interactive prototype](../../SceneReady-Buttons.html)

Approved refers to the visual scope in the handoff. Open means there is no recorded approval. The Expo app now implements the approved Library carousel and production overview alongside local import and rehearsal setup. This is implementation status, not device verification. The HTML demonstrates the following states.

| Screen or state | Purpose | Design | Prototype evidence |
|---|---|---|---|
| Onboarding | Explain local use and accessible setup | Open | [Three-step mockup](../../mockups/SceneReady-Onboarding%281%29.html) and native first-run walkthrough with an optional spoken cue, line visibility and direct import |
| Library | Browse active productions and resume | Approved D05 | [Carousel](approved/library.png), native [Library](../../src/rehearsal/Library.tsx) |
| All Scripts | Find, select or restore a production | Approved D05 | [Collection](approved/collection.png), native search and active/archive groups |
| Compact list | Browse with less artwork | Open | Absent |
| Import | Prepare a production in a guided sheet without leaving Library | Open | [Import reference](../../mockups/import.html); native floating title sheet, Low Tide sample title, six color swatches and six original SVG motifs, optional playwright on Import Script, app-private photo cover, selectable-text and scanned PDFs with on-device OCR, paste and sample paths |
| Import summary and script editor | Review parsed scenes and characters, correct dialogue and speakers, and organize scenes | Open | Native summary, line editor, stage directions, scene rename/reorder/split/merge, add/remove lines and role choice |
| Production Overview | Resume or start a run and access the script, cast and notes | Approved D06 | [Overview](approved/overview.png), native [Library](../../src/rehearsal/Library.tsx) |
| Act and scene list | Filter by role, inspect paused runs and select a scene | Approved within overview D06 | [Scrolled overview](approved/scenes.png), native scene rows and role filter |
| Cast and voices | Select one or more roles, assign and preview voices | Open | [Cast reference](../../mockups/cast.html) and native multi-select roster |
| New Rehearsal | Choose one scene or all applicable cues | Approved D07 | [Picker](approved/mode-picker.png) |
| Scene choice and cue confirmation | Confirm scope and preserve paused runs | Open | Follow-up dialogs |
| Rehearsal settings and audio preparation | Mode, scenes, roles, visibility, directions and cue timing | Open | [Setup v2](../../mockups/SceneReady-Setup-v2.html) and [native setup](../../src/rehearsal/Setup.tsx). Manual, mic-off Follow cues or opt-in hands-free advancement, optional Reverb download and local cue preparation. |
| Rehearsal Player | Follow dialogue and control the run | **Unresolved D09** | Native [Player](../../src/rehearsal/Player.tsx) follows the recorded mockup; Record requests one turn of on-device transcription. Hands-free waits for a full normalized response match. Review appears after rehearsal |
| Hidden line reveal | Request a prompt without previewing the answer | Concept approved D08 | Absent |
| Paused and minimized player | Stop capture, resume or begin another attempt | Open | In-memory resume only |
| Report and note detail | Review annotated dialogue, correct or dismiss notes | Open | Sample completion message |
| Targeted practice | Repeat a flagged passage with its original cue | Open | Absent |
| Activity and history | Browse prior runs, reports and production progress | Open | [Activity mockup](../../mockups/SceneReady-Activity.html) and native weekly chart, filters, saved reports and resume bar |
| Account and settings | Local profile, rehearsal defaults, voices, accessibility and privacy | Open | [Account mockup](../../mockups/SceneReady-Account.html) and [native Account](../../src/rehearsal/Account.tsx) with an optional local photo |

## Intended flow

```mermaid
flowchart TD
  L[Library] <--> C[All Scripts]
  L --> O[Production Overview]
  L --> I[Import and review] --> O
  O --> M[New Rehearsal]
  M -->|Full Scene| S[Choose one scene]
  M -->|Cue Run| A[All scenes with role]
  S --> P[Settings and cue preparation]
  A --> P
  P --> R[Rehearsal Player]
  L -->|Resume| R
  O -->|Resume| R
  R -->|Finish| N[Line notes]
  N -->|Practice with cue| R
```

For complete navigation including Activity and Account see the [flowchart](../SceneReady_Flowchart.md).

The Library carousel moves and scales neighboring books together. The overview scales in and player turns move vertically. Account uses a blurred local photo fading into paper, with a neutral fallback. Import stays above the mounted Library as a bottom sheet; its wizard steps slide between states. The saved reduced-motion preference bypasses these transitions and the sheet animation.

### Native report exploration · December 29, 2026

[Report reference](../../mockups/report.html) and [Expo implementation](../../src/rehearsal/Report.tsx) remain open for review. Finish a run for its summary or minimize the player and select Sample report for the supplied Twelfth Night comparisons. Sample Heard text is simulated. Other Heard text comes from optional on-device recognition. New reports compare recorded transcripts to script attempts, separately identify unaided matches, count every prompt, and exclude missing transcripts from the denominator. Differences are underlined for review. Legacy reports show prompt use only. Consecutive lines in a single turn count separately as lines. Revising a label or dismissing a note leaves prompt history intact. Practice with cue returns to the selected note. Completed reports and note edits persist locally. Sample report edits stay in memory.
