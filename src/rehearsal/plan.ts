export type Line = { id: string; speaker: string | null; text: string; page?: number };
export type Scene = { id: string; title: string; lines: Line[] };
export type Mode = { kind: 'cue' } | { kind: 'full'; sceneId: string };
export type Step = {
  scene: Scene;
  kind: 'cue' | 'actor';
  lines: Line[];
  previous?: Line;
};

export function plan(scenes: Scene[], actor: string, mode: Mode): Step[] {
  const steps: Step[] = [];
  for (const scene of scenes) {
    if (mode.kind === 'full' && scene.id !== mode.sceneId) continue;
    let previous: Line | undefined;
    let turn: Step | undefined;
    for (const line of scene.lines) {
      if (line.speaker === null) continue;
      if (line.speaker === actor) {
        if (!turn) {
          turn = { scene, kind: 'actor', lines: [], previous };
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
