import type { Note, Category } from './reportData';
import type { preview } from './edition';

export type Run = {
  id:string; at:number; edition:typeof preview; elapsed:number; replays:number;
  attempts?:import('./voiceSession').Attempt[];
  visited:number[]; prompts:number[]; promptCount?:number; notes:Note[];
};

export function describe(run:Run) {
  const {steps,title,showId,label}=run.edition;
  const scenes=new Map<string,string>();
  const roles=new Set<string>();
  for(const step of steps){
    scenes.set(step.scene.id,step.scene.title);
    const speaker=step.lines[0]?.speaker;
    if(step.kind==='actor' && speaker) roles.add(speaker);
  }
  return {id:run.id, at:run.at, showId, title, mode:label, roles:[...roles],
    scenes:[...scenes.values()], tags:[...new Set(run.notes.flatMap(n=>[n.category,...Object.values(n.marks??{})]))]};
}
export type Entry=ReturnType<typeof describe>;
export type Filters={production?:string; mode?:string; note?:Category|'any'};

export function matches(row:Entry,filters:Filters,query:string){
  const {production,mode,note}=filters;
  return (!production || row.showId===production) && (!mode || row.mode===mode)
    && (!note || (note==='any'?row.tags.length>0:row.tags.includes(note)))
    && [row.title,row.mode,...row.scenes,...row.roles].join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export function dayKey(at:number) {
  const d=new Date(at);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
}

export function week(rows:Entry[],offset:number,now=Date.now()){
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date(now);
    date.setHours(12,0,0,0);
    date.setDate(date.getDate()+offset*7+i-6);
    return {date,key:dayKey(date.getTime()),items:[] as Entry[]};
  });
  const buckets=new Map(days.map(d=>[d.key,d.items]));
  for(const row of rows) buckets.get(dayKey(row.at))?.push(row);
  return days;
}
