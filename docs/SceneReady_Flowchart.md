# SceneReady · App flow

[Product requirements v0.5](./SceneReady_PRD_v0.5%281%29.md) · Proposed mobile navigation · [Current visual decisions](design/DECISIONS.md)

## 1. Navigation

Library, Activity and Account are persistent tabs. Each production keeps its own role, voice assignments, rehearsal mode and place.

```mermaid
flowchart TD
    First([First launch]) --> Intro[Onboarding] --> Tabs[Main navigation]
    Tabs --> Library
    Tabs --> Activity
    Tabs --> Account
    Library --> Name[Name show]
    Name --> Cover[Choose cover color and artwork]
    Cover --> Source{Add script}
    Source -->|PDF| Extract[Read PDF pages locally]
    Source -->|Paste text| Paste[Paste or correct text]
    Source -->|Try sample| Parse[Find scenes and speakers]
    Extract -->|Image-only pages| OCR[Recognize text on device]
    OCR -->|Text recognized| Parse
    OCR -->|No readable text| Paste
    Extract -->|No readable text| Paste
    Extract -->|Embedded text| Parse
    Paste --> Parse
    Parse --> Imported[Review import summary]
    Imported --> Review[Review lines and manage scenes]
    Review --> Correction[Edit lines or scenes]
    Correction --> Review
    Review --> Role[Choose actor role]
    Imported --> Role
    Role --> Ready[Confirm script]
    Ready --> Show[Script overview]
    Library -->|Open saved show| Show
    Library -->|Resume| Player[Active rehearsal]
    Show --> Edit[Edit script]
    Show --> Cast[Assign and preview voices]
    Show --> Setup[Rehearsal setup]
    Setup --> Player
    Player --> Report[Rehearsal report]
    Activity --> History[Practice history] --> Report
    Activity --> Stats[Progress by show]
    Account --> Profile[Edit local profile]
    Account --> Settings[Accessibility, audio, storage and privacy]
```

## 2. Setup and playback

Both modes support visible or hidden answers. Prepare missing cue audio locally with Reverb. If unavailable, offer an offline system voice or text cues with manual advance.

```mermaid
flowchart TD
    Role[Select role] --> Mode{Mode}
    Mode -->|Cue Run| All[All scenes with this role]
    Mode -->|Full Scene| One[Choose one scene]
    All --> Prefs[Line visibility, pace and directions]
    One --> Prefs
    Prefs --> Audio[Prepare and cache cues]
    Audio --> Start[Start rehearsal]
    Start --> Play[Active rehearsal]
    Play -->|Pause or minimize| Pause[Stop playback and recording]
    Pause -->|Resume from player| Play
    Play -->|Finish| Report[Annotated line notes]
```

### Cue Run

Group consecutive lines by the actor into one turn. Announce scene changes and continue automatically. Only use cues from the current scene.

```mermaid
flowchart TD
    Next[Find next actor turn] --> Cue{Preceding dialogue?}
    Cue -->|Yes| Read[Play only the last spoken line]
    Cue -->|No| Open["Show ‘You start’"]
    Read --> Wait[Wait for actor]
    Open --> Wait
    Wait --> Save[Record result or manual skip]
    Save --> More{More turns in this show?}
    More -->|Yes| Next
    More -->|No| Report[Line notes]
```

### Full Scene

Follow the dialogue as it is spoken. Keep the actor’s turn active through dramatic pauses. Scrolling away suspends automatic scrolling until the actor chooses **Back to current line**.

```mermaid
flowchart TD
    Next[Read next turn] --> Who{Whose turn?}
    Who -->|Other role| Speak[Play dialogue]
    Who -->|Actor| Wait[Wait for actor]
    Wait --> Save[Record result or manual skip]
    Speak --> More{More dialogue in scene?}
    Save --> More
    More -->|Yes| Next
    More -->|No| Report[Line notes]
```

## 3. Report and targeted practice

```mermaid
flowchart TD
    Finish[Finished rehearsal] --> Report[Annotated script]
    History[Practice history] --> Report
    Report --> Filter[Filter by note type]
    Filter --> Note[Select highlighted words]
    Report --> Note
    Note --> Compare[Compare script and transcript]
    Compare --> Edit[Correct, reclassify or dismiss]
    Edit --> Report
    Compare --> Retry[Practice with preceding cue]
    Retry --> Attempt[Retry selected line]
    Attempt --> Report
```

| Westminster label | Highlight |
| --- | --- |
| Called line | Blue |
| Paraphrased | Purple |
| Stumbled | Pink |
| Added words | Green |
| Swapped words | Yellow |
| Skipped | Red |

Pair each highlight with its label. Keep uncertain transcriptions under **Needs review** and exclude them from error counts. Replaying a cue does not count as calling for a line.
