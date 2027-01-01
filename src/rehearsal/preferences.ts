import { useSyncExternalStore } from 'react';
import { openDatabaseSync } from 'expo-sqlite';
import { defaults } from './settings';

const initial = {
  onboarded:false, name:'Scott Ruiz Gomez', photo:'', motion:false, solid:false,
  speed:defaults.speed, delay:defaults.delay, lines:defaults.lines, directions:defaults.directions,
};
export type Preferences = typeof initial;
const db=openDatabaseSync('library.sqlite');
db.execSync('CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
const saved=db.getFirstSync<{data:string}>('SELECT data FROM preferences WHERE id=1');
let current:Preferences={...initial,...(saved?JSON.parse(saved.data):{})};
const listeners=new Set<()=>void>();

function subscribe(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}
export function usePreferences(){
  return useSyncExternalStore(subscribe,()=>current);
}
export function updatePreferences(change:Partial<Preferences>){
  const next={...current,...change};
  db.runSync('INSERT OR REPLACE INTO preferences VALUES (1,?)',JSON.stringify(next));
  current=next;
  listeners.forEach(listener=>listener());
}
export function rehearsalDefaults(){
  const {speed,delay,lines,directions}=current;
  return {...defaults,speed,delay,lines,directions};
}
