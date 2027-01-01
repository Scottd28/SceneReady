import type { Scene } from './plan';

export type Settings = {
  reverb?:boolean;
  followCues?:boolean;
  cue: boolean;
  sceneId?: string;
  lines: boolean;
  directions: boolean;
  speed: number;
  delay: number;
};

export const defaults: Settings = {
  cue: false, lines: false, directions: false, speed: 1, delay: 0.5,
};

export const scales = {
  speed: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
  delay: [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3],
};

export function scope(scenes: Scene[], roles: string[], sceneId?: string) {
  const parts = new Set(roles);
  const available = scenes.filter(scene =>
    scene.lines.some(line => line.speaker !== null && parts.has(line.speaker)));
  return { available, selected: available.find(scene => scene.id === sceneId) ?? available[0] };
}
