export type Line = { id: string; speaker: string | null; text: string; page?: number; passage?:boolean };
export type Scene = { id: string; title: string; lines: Line[] };
export type Mode = { kind: 'cue' } | { kind: 'full'; sceneId: string };
export type Step = {
  scene: Scene;
  kind: 'cue' | 'actor' | 'direction';
  lines: Line[];
  previous?: Line;
  switchFrom?: string;
};

export function plan(scenes: Scene[], actor: string | readonly string[], mode: Mode, directions = false): Step[] {
  const parts = new Set(typeof actor === "string" ? [actor] : actor);
  const steps: Step[] = [];
  for (const scene of scenes) {
    if (mode.kind === 'full' && scene.id !== mode.sceneId) continue;
    let previous: Line | undefined;
    let turn: Step | undefined;
    for (const line of scene.lines) {
      if (line.speaker === null) {
        if (directions && mode.kind === 'full') {
          steps.push({scene, kind:'direction', lines:[line]});
          turn = undefined;
        }
        continue;
      }
      if (parts.has(line.speaker)) {
        if (!turn || turn.lines[0]?.speaker !== line.speaker) {
          const switchFrom: string | undefined = turn?.lines[0]?.speaker ?? undefined;
          turn = { scene, kind: 'actor', lines: [], previous: switchFrom ? undefined : previous, switchFrom };
          steps.push(turn);
        }
        turn.lines.push(line);
      } else {
        turn = undefined;
        previous = line;
        if (mode.kind === 'full') steps.push({ scene, kind: 'cue', lines: [line] });
      }
    }
  }
  return steps;
}
