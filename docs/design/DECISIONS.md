# Design decisions

Baseline recorded December 29, 2026 from Scott’s pasted ChatGPT handoff and [SceneReady-Buttons.html](../../SceneReady-Buttons.html). The handoff identifies the approved directions. Measurements and demo interactions are observations. Earlier conversation details absent from the handoff remain unknown.

| ID | Status | Decision and implications |
|---|---|---|
| D01 | Approved | Native iOS visual language. Use large titles, familiar controls and sheets. Android remains required with equivalent platform behavior. |
| D02 | Approved | Stripe Press-inspired physical editions. Keep the spine, artwork, author and title recognizable across sizes. |
| D03 | Approved | Adaptive production colors replace a universal moss accent in production-specific UI. Global accent outside a production remains open. |
| D04 | Approved | Liquid Glass on controls where legibility holds. Preserve solid dialogue backgrounds. |
| D05 | Approved | Library carousel and All Scripts collection supersede the PRD §6.5 default shelf rows. Preserve active and archived groups, resume and search. Compact list remains a requirement awaiting design. |
| D06 | Approved | Production Overview retains the book artwork, current run, Resume, New Rehearsal, shortcuts and scenes grouped by act. |
| D07 | Approved | Rehearsal mode picker uses Full Scene first and Cue Run second. Show scope and role before starting. Visual prominence alone does not select a mode. |
| D08 | Concept approved | Three dots reveal the actor’s line. Placement, gesture, duration, accessibility and how an off-book prompt is recorded require review. |
| D09 | Unresolved | Rehearsal Player. Neither the demo dialog nor the previous dark mockup settles the design. See the [brief](PLAYER.md). |

## Earlier work and limits

Scott rejected the initial text-only app presentation as generic and incomplete. Keep its tested sequencing logic available. Its stacked green buttons and sample report carry no design approval. The earlier image boards are exploratory. No other specific rejected alternatives were supplied.

The HTML simulates three turns per scene, stores runs in memory and has placeholder dialogs. These choices do not establish native behavior. The PRD’s local persistence, privacy, audio, reporting and accessibility requirements still apply.

## Recording changes

Append a dated entry with an ID, screen, status, Scott’s decision, reason, linked evidence and any superseded IDs. Mark a direction rejected only when Scott has rejected it. Update [SCREENS.md](SCREENS.md) in the same change.
