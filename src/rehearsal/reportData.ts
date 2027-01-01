import type { Step } from './plan';

export const colors = {
  'Swapped words': '#ffe080', 'Called line': '#92ceff', 'Needs review': '#e5e8f9',
  Paraphrased: '#d9adff', Stumbled: '#ffa5cd', 'Added words': '#93efba', Skipped: '#ff9d95', Dropped: '#ffad99',
};
export type Category = keyof typeof colors;
export type Note = { index: number; marks?:Record<number,Category>; verified?:number[]; confirmed?: number[]; corrections?: Record<number,string>; endIndex?:number; category: Category; heard?:string; comparison?: [string, string] };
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

export function reachedLines(steps:Step[], visited:number[]) {
  return [...new Set(visited)].reduce((total,i)=>{
    const step=steps[i];
    return total+(step?.kind==='actor'?step.lines.length:0);
  },0);
}

export const lineKey=['Called line','Paraphrased','Stumbled','Added words','Swapped words','Skipped'] as const;

export function markFor(note:Note,offset:number){
  if(note.confirmed?.includes(offset))return undefined;
  return note.marks?.[offset]??note.category;
}

// Presentation only. An alignment difference isn't a confirmed acting error.
export function highlightFor(note:Note, part:{offset:number;count:number;heard:string}):Category|undefined {
  const category=markFor(note,part.offset);
  if(!category || note.marks?.[part.offset])return category;
  if(category!=='Needs review' && category!=='Called line' && category!=='Dropped')return category;
  if(!part.count)return 'Added words';
  return part.heard?'Swapped words':'Skipped';
}
