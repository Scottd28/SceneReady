# Screen inventory

[Design guide](DESIGN.md) · [Decisions](DECISIONS.md) · [Interactive prototype](../../SceneReady-Buttons.html)

Approved refers to the visual scope in the handoff. Open means there is no recorded approval. The Expo app currently offers a separate text-only rehearsal exercise. The HTML demonstrates the following states.

| Screen or state | Purpose | Design | Prototype evidence |
|---|---|---|---|
| Onboarding | Explain local use and accessible setup | Open | Absent |
| Library | Browse active productions and resume | Approved D05 | [Carousel](approved/library.png) |
| All Scripts | Find, select or restore a production | Approved D05 | [Collection](approved/collection.png), search and restore |
| Compact list | Browse with less artwork | Open | Absent |
| Import | Choose a PDF or paste text | Open | Add control only |
| Script review and editor | Correct speakers, dialogue, directions and scene order | Open | Script shortcut placeholder |
| Production Overview | Resume or start a run and access the script, cast and notes | Approved D06 | [Overview](approved/overview.png) |
| Act and scene list | Filter by role, inspect paused runs and select a scene | Approved within overview D06 | [Scrolled overview](approved/scenes.png) |
| Cast and voices | Select actor role, assign and preview voices | Open | Cast placeholder |
| New Rehearsal | Choose one scene or all applicable cues | Approved D07 | [Picker](approved/mode-picker.png) |
| Scene choice and cue confirmation | Confirm scope and preserve paused runs | Open | Follow-up dialogs |
| Rehearsal settings and audio preparation | Visibility, timing, directions, consent, download, retry and offline fallback | Open | Absent |
| Rehearsal Player | Follow dialogue and control the run | **Unresolved D09** | Manual turn counter only |
| Hidden line reveal | Request a prompt without previewing the answer | Concept approved D08 | Absent |
| Paused and minimized player | Stop capture, resume or begin another attempt | Open | In-memory resume only |
| Report and note detail | Review annotated dialogue, correct or dismiss notes | Open | Sample completion message |
| Targeted practice | Repeat a flagged passage with its original cue | Open | Absent |
| Activity and history | Browse prior runs, reports and production progress | Open | In-memory report list |
| Account and settings | Local profile, accessibility, audio, storage, privacy and appearance | Open | Placeholder |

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

### Native report exploration · December 29, 2026

[Report reference](../../mockups/report.html) and [Expo implementation](../../src/rehearsal/Report.tsx) remain open for review. Finish a run for its summary or minimize the player and select Sample report for the supplied Twelfth Night comparisons. Only the sample contains simulated Heard text. The ring measures the share of distinct actor turns reached without requesting a prompt, including turns with visible lines. It does not measure speech accuracy. Revising a label or dismissing a note leaves prompt history intact. Practice with cue returns to the selected note. Changes are in memory only.
