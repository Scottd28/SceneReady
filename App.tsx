import Account from './src/rehearsal/Account';
import type { Tab } from './src/rehearsal/Tabs';
import Activity from './src/rehearsal/Activity';
import { saveRun } from './src/rehearsal/historyStore';
import type { Run } from './src/rehearsal/history';
import Import, { coverFor, library, saveCast } from './src/rehearsal/Import';
import Cast from './src/rehearsal/Cast';
import Library from './src/rehearsal/Library';
import Setup from './src/rehearsal/Setup';
import { rehearsalDefaults, usePreferences } from './src/rehearsal/preferences';
import { useState, useCallback, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import Report from './src/rehearsal/Report';
import Player from "./src/rehearsal/Player";
import { preview } from "./src/rehearsal/edition";
import type { Show } from './src/rehearsal/importScript';
import { PageTransition } from './src/rehearsal/Transitions';

function Practice() {
  const {motion}=usePreferences();
  const [edition, setEdition] = useState(preview);
  const [minimized, minimize] = useState(true);
  const [importing, setImporting] = useState(false);
  const [shows, refresh] = useState(library);
  const [resumed, resume] = useState(false);
  const [index, setIndex] = useState(-1);
  const [notes, setNotes] = useState<number[]>([]);
  const [setupShow,setup]=useState<Show>();
  const [casting,setCasting]=useState<string>();
  const castShow=shows.find(show=>show.id===casting);
  const [visited, visit] = useState<number[]>([]);
  const [sample, setSample] = useState(false);
  const [account,showAccount]=useState(false);
  const [focusShowId,focusShow]=useState<string>();
  function navigate(tab:Tab){
    showAccount(tab==='Account');
    showActivity(tab==='Activity'?'':undefined);
  }
  const [activity,showActivity]=useState<string>();
  const [finished,finish]=useState<Run>();
  const elapsed=useRef(0);
  const [replays, setReplays] = useState(0);
  const addTime = useCallback((ms: number) => {elapsed.current+=ms;}, []);
  const { steps } = edition;

  function begin(next: typeof preview) {
    setEdition(next);
    setIndex(0);
    setNotes([]);
    visit([0]);
    elapsed.current=0;
    finish(undefined);
    showActivity(undefined);
    setReplays(0);
    setSample(false);
    minimize(false);
    resume(false);
  }
  if(setupShow) return <PageTransition route={'setup-'+setupShow.id} reducedMotion={motion}><Setup show={setupShow} cover={coverFor(setupShow)}
    close={()=>setup(undefined)} save={show=>{saveCast(show);refresh(library());setup(show);}}
    start={next=>{setup(undefined);begin(next);}}/></PageTransition>;
  if(castShow) return <PageTransition route={'cast-'+castShow.id} reducedMotion={motion}><Cast show={castShow} cover={coverFor(castShow)}
    close={()=>setCasting(undefined)} save={show=>{saveCast(show);refresh(library());}}/></PageTransition>;
  if (sample) return <PageTransition route="sample-report" reducedMotion={motion}><Report edition={preview} sample prompts={[1]} visited={[0,1,2]}
    elapsed={78000} replays={2} close={() => setSample(false)} again={() => begin(preview)} /></PageTransition>;
  if(minimized && account) return <PageTransition route="account" reducedMotion={motion}><Account navigate={navigate}/></PageTransition>;
  if(minimized && activity!==undefined) return <PageTransition route={'activity-'+activity} reducedMotion={motion}><Activity shows={shows} production={activity}
    navigate={navigate} begin={begin}
    paused={steps[index]?{edition,index,resume:()=>{showActivity(undefined);resume(false);minimize(false);}}:undefined}/></PageTransition>;
  if (minimized) return <View style={{flex:1}}>
    <PageTransition route={'library-'+(focusShowId??'')} reducedMotion={motion}><Library shows={shows}
    paused={steps[index] ? { edition, index, resume: () => { showActivity(undefined); resume(false); minimize(false); } } : undefined}
    focusShowId={focusShowId} navigate={navigate} importScript={() => setImporting(true)}
    setup={(show, sceneId) => setup(sceneId
      ? { ...show, settings: { ...rehearsalDefaults(), ...show.settings, cue: false, sceneId } }
      : show)}
    cast={show => setCasting(show.id)}
    lineNotes={show => show.id === 'ring-demo' ? setSample(true) : showActivity(show.id)}
    setArchived={(show, archived) => {
      saveCast({ ...show, archived });
      refresh(library());
    }}/></PageTransition>
    <Import visible={importing} close={()=>{refresh(library());setImporting(false);}}
      onComplete={show=>{refresh(library());focusShow(show.id);setImporting(false);}}/>
  </View>;

  if (finished) return <PageTransition route="report" reducedMotion={motion}><Report {...finished} sample={false} atTime={finished.at} savedNotes={finished.notes}
    reviseNotes={next=>{const updated={...finished,notes:next};saveRun(updated);finish(updated);}}
    close={()=>minimize(true)} again={()=>begin(edition)}/></PageTransition>;

  return <PageTransition route="player" reducedMotion={motion}><Player edition={edition} index={index} resumed={resumed}
    move={position => {
      if (steps[position]) visit(old => old.includes(position) ? old : [...old, position]);
      if(position===steps.length){
        const at=Date.now();
        const run:Run={id:String(at),at,edition,visited,elapsed:elapsed.current,replays,prompts:notes,
          notes:[...notes].sort((a,b)=>a-b).map(index=>({index,category:'Called line'}))};
        saveRun(run);
        finish(run);
      }
      setIndex(position);
    }}
    onElapsed={addTime} onReplay={() => setReplays(n => n + 1)}
    prompt={() => setNotes(old => old.includes(index) ? old : [...old, index])}
    minimize={() => { resume(true); minimize(true); }} /></PageTransition>;
}

export default function App() {
  return <SafeAreaProvider><Practice /></SafeAreaProvider>;
}
