import { afterPlayback, spokenCue } from './voiceSession';
import { useSpeech } from './speech';
import { PageTransition } from './Transitions';
import { usePreferences } from './preferences';
import { Art, Lens, Stage } from './Artwork';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { preview } from './edition';
import { MaterialIcons } from '@expo/vector-icons';

type Props = {
  edition: typeof preview;
  index: number;
  resumed: boolean;
  manual?:()=>void;
  exposed?:(index:number)=>void;
  review?:(at:number,samples:Float32Array)=>void;
  transcript?:(index:number,text:string,dropped?:boolean)=>void;
  onReplay?: () => void;
  onElapsed?: (ms: number) => void;
  nextPosition?:()=>number;
  move: (position: number) => void;
  prompt: () => void;
  minimize: () => void;
};

function Control({name, action, children}: {name: string; action: () => void; children: ReactNode}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={action}
    style={({pressed}) => [s.control, pressed && {opacity: .55}]}>{children}</Pressable>;
}

function Skip({back = false}) {
  return <View style={[s.row, back && {transform: [{rotate: '180deg'}]}]}>
    <View style={s.triangle}/><View style={s.triangle}/>
  </View>;
}

const role = (name: string) => name.slice(0,1) + name.slice(1).toLowerCase();

export default function Player({edition, index, resumed, move, nextPosition, prompt, minimize, manual, exposed, transcript, review, onReplay, onElapsed}: Props) {
  const {motion}=usePreferences();
  const [paused, pause] = useState(resumed);
  const [menu, options] = useState(false);
  const [peek, reveal] = useState(false);
  const [visible, showLines] = useState(edition.linesVisible);
  const speech=useSpeech(edition.reviewAudio&&review?samples=>review(index,samples):undefined);
  const [replaying, replay] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const {steps, label} = edition;
  const current = steps[index]!;
  const mine = current.kind === 'actor';
  const cue = mine ? current.previous : current.lines[0];
  const speaker = cue?.speaker ? role(cue.speaker) : cue ? 'Stage direction' : '';
  const response = current.lines.map(line => line.text).join('\n');
  const recording=speech.listening;
  const answerStyle=[s.answer,response.length>180&&s.monologue];
  const automatic=edition.handsFree&&!!transcript;
  const next=useRef(()=>{});
  const moving=useRef(false);
  next.current=()=>go(index+1);
  function recordTurn(){
    if(!transcript)return;
    if(recording)return speech.finish(()=>next.current());
    void speech.record((text,dropped)=>transcript(index,text,dropped),{expected:response,advance:()=>next.current()});
  }
  function afterCue(){
    if(moving.current)return;
    const action=afterPlayback(mine,automatic,edition.followCues);
    if(action==='advance')next.current();
    if(action==='listen')recordTurn();
  }
  useEffect(()=>{if(mine&&visible)exposed?.(index);},[index,visible]);
  useEffect(()=>{
    const text=spokenCue(steps,index);
    moving.current=false;
    if(!paused){
      if(text)speech.speak(text,edition.speed,edition.delay,afterCue,edition.audio?.[index]);
      else if(mine)afterCue();
    }
    return speech.cancel;
  },[index,paused]);
  const adjacent = (offset: number) => {
    const step = steps[index + offset];
    if (!step || step.scene.id !== current.scene.id) return '';
    const line = step.kind === 'actor' ? step.previous : step.lines[0];
    return line?.id === cue?.id ? '' : line?.text;
  };

  useEffect(()=>{
    if(replaying&&!speech.playing)replay(false);
  },[replaying,speech.playing]);
  const started = useRef<number | null>(null);
  function flushTime(){
    if(started.current!==null) onElapsed?.(performance.now()-started.current);
    started.current=null;
  }
  useEffect(() => {
    if (paused || !onElapsed) return;
    started.current = performance.now();
    return flushTime;
  }, [paused, onElapsed]);

  function stop() {
    speech.cancel();
    pause(true);
  }
  useEffect(() => {
    const state = AppState.addEventListener('change', value => {
      if (value !== 'active') stop();
    });
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', stop) : undefined;
    return () => { state.remove(); blur?.remove(); };
  }, []);

  function go(position: number) {
    if(moving.current)return;
    moving.current=true;
    speech.keepFinal();
    if(position===index+1&&nextPosition)position=nextPosition();
    speech.cancel();
    reveal(false);
    replay(false);
    options(false);
    pause(false);
    if(position===steps.length) flushTime();
    move(position);
    if(position===index)moving.current=false;
  }

  function repeat() {
    if (!cue || recording || paused || speech.busy) return;
    onReplay?.();
    replay(true);
    reveal(false);
    scroll.current?.scrollTo({y: 0, animated: false});
    speech.speak(cue.text,edition.speed,0,afterCue,edition.audio?.[index]);
  }

  return <Stage cover={edition.cover}>
    <StatusBar barStyle="light-content"/>
    <SafeAreaView style={[s.fill,{paddingHorizontal:28}]}>
      <View style={s.fill} accessibilityElementsHidden={menu} importantForAccessibility={menu ? 'no-hide-descendants' : 'auto'}>
        <Control name="Minimize" action={()=>{speech.cancel();minimize();}}><MaterialIcons name="keyboard-arrow-down" size={28} color="white" /></Control>
        <View style={s.row}>
          <Art cover={edition.cover} style={s.cover}/>
          <View style={s.flex}>
            <Text style={s.title}>{edition.title}</Text>
            <Text style={s.subtitle}>{current.scene.title}</Text>
          </View>
          <Control name="Rehearsal options" action={() => { stop(); options(true); }}>
            <View style={[s.glass, s.settings]}><Lens/><MaterialIcons name="tune" size={22} color="white" /></View>
          </Control>
        </View>
        <PageTransition route={'turn-'+index} reducedMotion={motion}>
        <ScrollView key={index} ref={scroll} style={s.flex} contentContainerStyle={s.script}>
          {!!adjacent(-1)&&<Text accessible={false} importantForAccessibility="no" numberOfLines={1} style={s.ghost}>{adjacent(-1)}</Text>}
          {(!mine||cue||current.switchFrom||(!visible&&!peek&&!recording))&&<View style={mine && (visible || peek) && !replaying ? s.dim : undefined}>
            {!!speaker && <Text style={s.speaker}>{speaker}</Text>}
            <Text accessibilityLiveRegion="polite" style={s.cue}>{cue?.text ?? (current.switchFrom ? 'Switch roles' : current.lines[0]?.passage && steps[index-1]?.scene.id===current.scene.id ? 'Keep going' : 'You start')}</Text>
          </View>}
          {mine && !replaying && <View style={s.actor}>
            <Text style={s.title}>{role(current.lines[0]!.speaker!)}</Text>
            {visible ? <Text style={answerStyle}>{response}</Text> :
              <Pressable accessibilityRole="button" accessibilityLabel={peek ? response + '. Hide my line' : 'Reveal my line'}
                onPress={() => { if (!peek) prompt(); reveal(!peek); }}>
                {peek ? <Text style={answerStyle}>{response}</Text> :
                  <View style={[s.glass,s.dots]}><Lens/>
                    <MaterialIcons name="visibility" size={20} color="white"/>
                    <Text style={s.meta}>Show line</Text>
                  </View>}
              </Pressable>}
          </View>}
          {!!adjacent(1)&&<Text accessible={false} importantForAccessibility="no" numberOfLines={1} style={s.ghost}>{adjacent(1)}</Text>}
        </ScrollView></PageTransition>
        {mine&&transcript&&!automatic&&!paused&&!speech.status&&<Text style={[s.meta,{textAlign:'center'}]}>On-device mic · A 5s pause advances the scene.</Text>}
        {edition.reviewAudio&&!!review&&mine&&recording&&<Text style={[s.meta,{textAlign:'center'}]}>Audio available in this report only</Text>}
        {!!speech.status&&<Text accessibilityLiveRegion="polite" style={[s.meta,{textAlign:'center',marginVertical:6}]}>{speech.status}</Text>}
        {speech.offer&&!speech.busy&&!paused&&<Control name="Download Whisper for offline recording" action={()=>void speech.download()}>
          <Text style={s.title}>Download Whisper · 179 MiB</Text>
        </Control>}
        {speech.busy?<Control name="Cancel" action={speech.cancel}><Text style={s.title}>Cancel</Text></Control>:speech.playing?<Control name="Stop cue" action={speech.cancel}><Text style={s.title}>Stop cue</Text></Control>:
          mine&&transcript&&!paused&&!replaying&&<Control name={recording?'Finish turn':'Record my line'} action={recordTurn}>
            <View style={[s.row,s.record,recording&&s.active]}><MaterialIcons name={recording?'stop':'mic'} size={23} color="white"/><Text style={s.title}>{recording?' Finish turn':' Record'}</Text></View>
          </Control>}
        {steps.length>1&&<View style={s.track}><View style={[s.progress,{width: `${100*(index+1)/steps.length}%`}]}/></View>}
        <View style={s.between}>
          <Text style={s.meta}>{paused ? 'Paused' : replaying ? 'Replay cue' : automatic?'Hands-free':edition.followCues&&mine?'Your turn':label}</Text>
          {steps.length>1&&<Text style={s.meta}>{index+1} of {steps.length}</Text>}
        </View>
        <View style={s.controls}>
          {recording?<Control name="Cancel recording" action={speech.cancel}><MaterialIcons name="mic-off" size={30} color="white"/></Control>:cue && !paused ? <Control name="Replay cue" action={repeat}><MaterialIcons name="replay" size={30} color="white" /></Control> : <View style={s.control}/>}
          <Control name={paused ? 'Resume' : 'Pause'} action={() => paused ? pause(false) : stop()}>
            <MaterialIcons name={paused ? 'play-arrow' : 'pause'} size={50} color="white" />
          </Control>
          <Control name={replaying && mine ? 'Return to response' : index+1 === steps.length ? 'Finish' : 'Next'}
            action={() => speech.busy?undefined:recording?speech.finish(()=>go(index+1)):go(replaying && mine ? index : index+1)}><MaterialIcons name={replaying&&mine?'undo':index+1 === steps.length ? 'check' : 'skip-next'} size={40} color="white" /></Control>
        </View>
      </View>
      {menu && <View accessibilityViewIsModal style={s.overlay}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => options(false)}/>
        <ScrollView style={s.menu}>
          <Text accessibilityRole="header" style={s.menuTitle}>Practice options</Text>
          <Text style={s.menuNote}>{automatic?'Resume turns the microphone on for your responses. Next moves ahead without waiting for a match.':'Record is optional. Use Next to advance.'}</Text>
          {([
            ...(automatic||edition.followCues?[['Switch to manual',()=>{manual?.();options(false);}] as const]:[]),
            [visible ? 'Hide my lines' : 'Show my lines', () => { showLines(!visible); reveal(false); options(false); }],
            ['Restart scene', () => go(steps.findIndex(item => item.scene.id === current.scene.id))],
            ['Minimize', minimize],
            ['Close', () => options(false)],
          ] as const).map(([name,action]) => <Pressable key={name} accessibilityRole="button" onPress={action} style={s.option}>
            <Text style={s.title}>{name}</Text>
          </Pressable>)}
        </ScrollView>
      </View>}
    </SafeAreaView>
  </Stage>;
}

const s = StyleSheet.create({
  flex:{flex:1},
  fill:{flex:1,backgroundColor:'transparent'},
  row:{flexDirection:'row',alignItems:'center'},
  control:{minWidth:56,minHeight:48,alignItems:'center',justifyContent:'center'},
  handle:{width:38,height:5,borderRadius:3,backgroundColor:'#ffffff77'},
  cover:{width:48,height:67,borderRadius:5,marginRight:14},
  title:{color:'white',fontSize:18,fontWeight:'700',letterSpacing:-.45},
  details:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,marginTop:4},
  subtitle:{fontSize:17,color:'#ffffffde'},
  glass:{backgroundColor:'#ffffff21',alignItems:'center',justifyContent:'center',borderRadius:28},
  settings:{width:44,height:44,gap:5},
  slider:{height:2,width:18,backgroundColor:'white',justifyContent:'center'},
  knob:{width:4,height:6,backgroundColor:'white',borderRadius:2},
  record:{minHeight:54,paddingHorizontal:28,borderRadius:27,backgroundColor:'#ffffff29',justifyContent:'center'},
  script:{flexGrow:1,paddingVertical:24,gap:18},
  ghost:{color:'#ffffff58',fontWeight:'700',fontSize:25,textShadowColor:'#ffffff55',textShadowRadius:6,marginVertical:7},
  dim:{opacity:.72},
  speaker:{fontWeight:'600',fontSize:16,color:'#ffffffdf',marginBottom:7},
  cue:{color:'white',fontSize:32,fontWeight:'700',letterSpacing:-1.1},
  actor:{alignSelf:'stretch',alignItems:'flex-start',gap:12},
  answer:{textAlign:'left',color:'white',fontSize:27,fontWeight:'700',letterSpacing:-.85},
  monologue:{textAlign:'left',alignSelf:'stretch',fontSize:21,lineHeight:30,fontWeight:'500',letterSpacing:0},
  dots:{width:132,height:48,flexDirection:'row',gap:8},
  active:{backgroundColor:'#932c39',borderColor:'#ff837b',borderWidth:2,shadowColor:'#ff625c',shadowOpacity:.75,shadowRadius:9,shadowOffset:{width:0,height:0}},
  track:{height:6,backgroundColor:'#ffffff44',borderRadius:4,marginTop:12},
  progress:{height:6,backgroundColor:'#ffffffe0',borderRadius:4},
  between:{flexDirection:'row',justifyContent:'space-between',marginTop:9},
  meta:{fontSize:14,fontWeight:'600',color:'#ffffffdf'},
  controls:{flexDirection:'row',justifyContent:'space-around',alignItems:'center',height:'14%',minHeight:62,maxHeight:130},
  triangle:{borderLeftColor:'white',borderLeftWidth:21,borderTopWidth:13,borderBottomWidth:13,borderTopColor:"transparent",borderBottomColor:'transparent',borderRadius:3},
  bar:{width:13,height:38,backgroundColor:'white',borderRadius:3,marginHorizontal:3},
  overlay:{...StyleSheet.absoluteFill,alignItems:'flex-end',paddingTop:'25%',paddingRight:20, paddingBottom:40},
  menu:{backgroundColor:'#1c2956fa',borderColor:'#ffffff55',borderWidth:1,borderRadius:22,paddingHorizontal:20,flexGrow:0},
  option:{minHeight:52,justifyContent:'center'},
  menuTitle:{color:'white',fontSize:18,fontWeight:'700',paddingTop:12},
  menuNote:{color:'#ffffffc9',fontSize:14,lineHeight:19,paddingVertical:6,maxWidth:260},
});
