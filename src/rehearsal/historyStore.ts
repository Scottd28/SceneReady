import { openDatabaseSync } from 'expo-sqlite';
import { describe, type Run, type Entry } from './history';
import type { Cover } from './Artwork';

const db=openDatabaseSync('library.sqlite');
db.execSync('CREATE TABLE IF NOT EXISTS rehearsals (id TEXT PRIMARY KEY, at INTEGER NOT NULL, summary TEXT NOT NULL, content TEXT NOT NULL)');

export function saveRun(run:Run){
  // Retain the actual wording once per step, without repeating entire scenes or Metro asset IDs.
  const {cover,steps,...details}=run.edition;
  const edition={...details,reviewAudio:false,cover:typeof cover==='number'?null:cover,
    steps:steps.map(step=>({...step,scene:{id:step.scene.id,title:step.scene.title,lines:[]}}))};
  db.runSync('INSERT OR REPLACE INTO rehearsals VALUES (?,?,?,?)',run.id,run.at,
    JSON.stringify(describe(run)),JSON.stringify({...run,edition}));
}
export function history(){
  return db.getAllSync<{summary:string}>('SELECT summary FROM rehearsals ORDER BY at DESC')
    .map(row=>JSON.parse(row.summary) as Entry);
}
export function readRun(id:string,cover:Cover){
  const row=db.getFirstSync<{content:string}>('SELECT content FROM rehearsals WHERE id=?',id);
  if(!row) return;
  const run=JSON.parse(row.content) as Run;
  run.edition.cover ??= cover;
  return run;
}
