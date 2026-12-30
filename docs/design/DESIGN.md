# SceneReady design guide

Start with the [interactive prototype](../../SceneReady-Buttons.html), [decision log](DECISIONS.md) and [screen inventory](SCREENS.md). For the next session, open the [player brief](PLAYER.md). Scott’s latest explicit decisions take priority. The [PRD](../SceneReady_PRD_v0.5%281%29.md) and [flowchart](../SceneReady_Flowchart.md) supply product behavior where the prototype stops.

## The visual baseline

| [Library](approved/library.png) | [All Scripts](approved/collection.png) | [Production](approved/overview.png) | [Scenes](approved/scenes.png) | [Mode picker](approved/mode-picker.png) |
|---|---|---|---|---|
| ![Blue Twelfth Night volume centered between two books](approved/library.png) | ![Search and paired covers](approved/collection.png) | ![Cover opens into a matching header](approved/overview.png) | ![Scene list with folded toolbar](approved/scenes.png) | ![Two choices in a native sheet](approved/mode-picker.png) |

Treat each production as a physical edition. The cover identifies the show even at a glance. Its color follows the actor from Library to the scene list. During rehearsal the speaker and cue take priority. Feedback waits until the end.

## Type and space

These are measured CSS values from the 408 × 850 reference. Use them to compare visual hierarchy. Native layouts must reflow with text size, device width and safe areas.

| Use | Prototype measurement | Native intent |
|---|---|---|
| Screen title | 34 px, bold system sans | Large platform title |
| Selected title | 30 px, 20 for long titles | Preserve the full title with room to wrap |
| Act heading and scene number | Georgia 25 and 21 px | Editorial serif, steady numeral alignment |
| Body and primary action | System 16 and 18 px | Scalable body and emphasized action |
| Sheet title, option, scope | 24, 18, 14 px | Read in that order, stack choices when crowded |
| Page and collection | 20 px side margins, 20 px column gap | Align controls with content |
| Scene rows and CTA | 76 px minimum row, 53 px action | Expand for larger text |
| Picker | 20 px inset, 12 px gap, 122 px minimum tile height, 22 px tile radius | Keep icon, name and scope together |

Use system typography for navigation and controls. Keep serif lettering for the editions and act hierarchy. Player dialogue typography remains open. Provide at least 44 pt iOS and 48 dp Android hit areas even for dots and small glyphs.

## Color and material

Warm paper `#FCFAF5`, ink `#191918`, cover lettering `#FFF0CF`. Keep a separate cover, wash and action color per production. The following are sample values from the prototype’s data array. A new palette needs its own contrast check.

| Edition | Cover | Library wash | Action |
|---|---|---|---|
| Twelfth Night | #112E78 | #BCCDF6 | #153994 |
| The Seagull | #B63221 | #F5C2AD | #A42D1B |
| Hamlet | #21211E | #D6C9A5 | #5E501C |
| The Importance of Being Earnest | #813147 | #EDD4DB | #813147 |
| A Midsummer Night’s Dream | #16473E | #BED9CC | #16473E |

- Give the 420 × 588 cover a narrow spine, subtle edge light, restrained corners and a cast shadow. Use a single graphic motif and typographic hierarchy. Carry the artwork into the overview header.
- Fade the selected wash into paper. Return to neutral paper in All Scripts so multiple editions can sit together.
- Use Liquid Glass for the floating tabs, toolbar and navigation over art. The HTML simulates glass with blur, light edges and shadow. Use opaque equivalents for reduced transparency and where contrast fails. Keep dialogue on a solid surface.
- Reserve the production accent for actions and selection. Keep Westminster labels independent of the book palette. Pair blue Called line, purple Paraphrased, pink Stumbled, green Added words, yellow Swapped words and red Skipped with text. Keep uncertain speech under Needs review.

## Interaction and motion

- Swipe between active editions, use page controls or arrow keys, or select an adjacent cover. Tapping the centered book opens its overview. A collection selection recenters the chosen book. Resume returns to the latest run. With no run, show New Rehearsal.
- The selected cover expands into a 330 px header. Its title, author and motif reposition together. The rail condenses after 138 px of scrolling. Reference timings are 585 ms opening, 460 ms closing, 550 ms wash, 320 ms picker entry and 160 ms button response.
- With reduced motion, switch states directly and preserve focus. Check every transition, including carousel and picker. The prototype only explicitly guards the book transition.
- Preserve production, role, scene and turn when returning. Keep actor dialogue out of the accessibility tree while hidden. Test large type, keyboard, VoiceOver, TalkBack, reduced motion and reduced transparency before claiming support.

## Working on one screen

1. Read the relevant [screen row](SCREENS.md), decision entries and [reference index](references/README.md). Identify the one decision under review.
2. Explore visually with the same production and dialogue across variants. Put candidates in [explorations](explorations/README.md).
3. Refine the selected direction. Integrate it into the single root HTML prototype and retest adjacent approved flows.
4. Record Scott’s explicit approval, scope and date in the log. Update the screen row and save a dated reference under [approved](approved/README.md). Preserve prior baselines.
5. Track native implementation and device verification separately. A visual approval alone says nothing about offline audio, persistence or accessibility tests.
