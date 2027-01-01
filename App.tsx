import { wave } from './src/rehearsal/wave';
import { soloRange, attemptNotes, type Attempt } from './src/rehearsal/voiceSession';
import Onboarding from './src/rehearsal/Onboarding';
import { BlurTargetView, BlurView } from 'expo-blur';
import Account from './src/rehearsal/Account';
import type { Tab } from './src/rehearsal/Tabs';
import Activity from './src/rehearsal/Activity';
import { saveRun } from './src/rehearsal/historyStore';
import type { Run } from './src/rehearsal/history';
import Import, { coverFor, library, saveCast } from './src/rehearsal/Import';
import Cast from './src/rehearsal/Cast';
import Library from './src/rehearsal/Library';
import Setup from './src/rehearsal/Setup';
import { rehearsalDefaults, updatePreferences, usePreferences } from './src/rehearsal/preferences';
import { useState, useCallback, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import Report from './src/rehearsal/Report';
import Player from "./src/rehearsal/Player";
import { preview } from "./src/rehearsal/edition";
import type { Show } from './src/rehearsal/importScript';
import { PageTransition } from './src/rehearsal/Transitions';

function Practice() {
  const {motion,solid,onboarded}=usePreferences();
  const libraryTarget=useRef<React.ComponentRef<typeof View>>(null);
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
  const attempts=useRef<Attempt[]>([]);
  const exposed=useRef(false);
  const called=useRef(false);
  const dropped=useRef(false);
  const takes=useRef(new Map<number,{audio:Uint8Array;text?:string}>());
  const transcripts=useRef(new Map<number,string>());
  const promptCount=useRef(0);
  const [replays, setReplays] = useState(0);
  const addTime = useCallback((ms: number) => {elapsed.current+=ms;}, []);
  const { steps } = edition;

  function begin(next: typeof preview) {
    takes.current.clear();
    setEdition(next);
    setIndex(0);
    setNotes([]);
    visit([0]);
    elapsed.current=0;
    finish(undefined);
    showActivity(undefined);
    attempts.current=[];exposed.current=false;called.current=false;
    dropped.current=false;
    transcripts.current.clear();
    promptCount.current=0;
    setReplays(0);
    setSample(false);
    minimize(false);
    resume(false);
  }
  if(!onboarded)return <Onboarding finish={requestImport=>{
    setImporting(requestImport);
    updatePreferences({onboarded:true});
  }}/>;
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
    <BlurTargetView ref={libraryTarget} style={{flex:1}}>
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
    </BlurTargetView>
    {importing&&!solid&&<BlurView style={StyleSheet.absoluteFill} intensity={22} tint="default"
      blurTarget={libraryTarget} blurMethod="dimezisBlurViewSdk31Plus"/>}
    <Import visible={importing} close={()=>{refresh(library());setImporting(false);}}
      onComplete={show=>{refresh(library());focusShow(show.id);setImporting(false);}}/>
  </View>;

  if (finished) return <PageTransition route="report" reducedMotion={motion}><Report takes={takes.current} {...finished} sample={false} atTime={finished.at} savedNotes={finished.notes}
    reviseNotes={next=>{const updated={...finished,notes:next};saveRun(updated);finish(updated);}}
    close={()=>{takes.current.clear();minimize(true);}} again={()=>begin({...edition,reviewAudio:false,handsFree:false})}/></PageTransition>;

  return <PageTransition route="player" reducedMotion={motion}><Player edition={edition} index={index} resumed={resumed}
    manual={()=>setEdition(old=>({...old,handsFree:false,followCues:false}))}
    exposed={()=>{exposed.current=true;}}
    review={(at,samples)=>takes.current.set(at,{audio:wave([samples],16000)})}
    transcript={(at,text,timeout)=>{
      const take=takes.current.get(at);
      if(take&&!take.text)take.text=text;
      dropped.current=!!timeout;transcripts.current.set(at,text);}}
    nextPosition={()=>soloRange(steps,index,transcripts.current.get(index)??'').end+1}
    move={position => {
      const step=steps[index];
      const end=Math.max(index,position-1);
      const reached=[...new Set([...visited,...Array.from({length:end-index+1},(_,i)=>index+i)])];
      if(step?.kind==='actor'){
        attempts.current.push({index,dropped:dropped.current,endIndex:end,script:steps.slice(index,end+1).flatMap(s=>s.lines.map(line=>line.text)).join(' '),
          visible:exposed.current,prompted:called.current,heard:transcripts.current.get(index)});
      }
      dropped.current=false;called.current=false;exposed.current=false;
      transcripts.current.delete(position);
      if (steps[position]) visit(reached.includes(position)?reached:[...reached,position]);
      if(position===steps.length){
        const at=Date.now();
        const run:Run={id:String(at),at,edition,visited:reached,elapsed:elapsed.current,replays,prompts:notes,promptCount:promptCount.current,
          attempts:attempts.current,
          notes:attemptNotes(notes,attempts.current)};
        saveRun(run);
        finish(run);
      }
      setIndex(position);
    }}
    onElapsed={addTime} onReplay={() => setReplays(n => n + 1)}
    prompt={() => {
      called.current=true;
      promptCount.current++;
      setNotes(old => old.includes(index) ? old : [...old, index]);
    }}
    minimize={() => { resume(true); minimize(true); }} /></PageTransition>;
}

export default function App() {
  return <SafeAreaProvider><Practice /></SafeAreaProvider>;
}
