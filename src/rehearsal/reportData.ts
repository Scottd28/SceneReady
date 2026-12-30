import type { Step } from './plan';

export const colors = {
  'Swapped words': '#ffe080', 'Called line': '#92ceff', 'Needs review': '#e5e8f9',
  Paraphrased: '#d9adff', Stumbled: '#ffa5cd', 'Added words': '#93efba', Skipped: '#ff9d95',
};
export type Category = keyof typeof colors;
export type Note = { index: number; category: Category; comparison?: [string, string] };
export const sampleNotes: Note[] = [
  { index: 0, category: 'Swapped words', comparison: ['since arrived', 'arrived since'] },
  { index: 1, category: 'Called line' },
  { index: 2, category: 'Needs review', comparison: ['means', '[unclear]'] },
];

export function summarize(steps: Step[], visited: number[], prompts: number[], elapsed: number) {
  const turns = [...new Set(visited)].filter(i => steps[i]?.kind === 'actor');
  const clean = turns.filter(i => !prompts.includes(i)).length;
  const seconds = Math.floor(elapsed / 1000);
  return {
    total: turns.length, clean, portion: turns.length ? clean / turns.length : null,
    time: Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
  };
}

export function tint(p: number) {
  const stops = [[255,92,89], [255,135,87], [255,220,93], [83,238,151]];
  const i = Math.min(2, Math.floor(p * 3));
  const rgb = stops[i]!.map((v,j) => Math.round(v + (stops[i+1]![j]! - v) * (p*3-i)));
  return 'rgb(' + rgb.join(',') + ')';
}
