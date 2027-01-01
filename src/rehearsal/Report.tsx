import TakeReplay from './TakeReplay';
import { reviewCounts, soloRange, phrases, coverage, type Phrase, outcomes, type Attempt } from './voiceSession';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Art, Stage } from './Artwork';
import { usePreferences } from './preferences';
import { useMemo, useState, useRef } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { highlightFor, colors, sampleNotes, summarize, type Category, type Note } from './reportData';
import type { preview } from './edition';
import Player from './Player';

type Props = {
  takes?:Map<number,{audio:Uint8Array;text?:string}>;
  edition: typeof preview;
  prompts: number[];
  attempts?:Attempt[];
  promptCount?: number;
  visited: number[];
  elapsed: number;
  replays: number;
  sample: boolean;
  savedNotes?: Note[];
  atTime?: number;
  reviseNotes?: (notes: Note[])=>void;
  initialCategory?: Category;
  close: () => void;
  again: () => void;
};

function ScoreRing({covered,total}:{covered:number;total:number}){
  const fraction=total?covered/total:0;
  const length=2*Math.PI*58;
  return <View style={s.ring} accessible accessibilityLabel={total?Math.round(fraction*100)+' percent':'No score'}>
    <Svg width={132} height={132} style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id="coverage" x1="0%" x2="100%" y1="0%" y2="100%">
        <Stop offset="0" stopColor="#88efff"/><Stop offset="1" stopColor="#51ee96"/>
      </LinearGradient></Defs>
      <Circle cx={66} cy={66} r={58} fill="none" stroke="#ffffff32" strokeWidth={11}/>
      {fraction>0&&<Circle cx={66} cy={66} r={58} fill="none" stroke="url(#coverage)" strokeWidth={11}
        strokeLinecap="round" strokeDasharray={[fraction*length,length]} transform="rotate(-90 66 66)"/>}
    </Svg>
    <Text adjustsFontSizeToFit numberOfLines={1} style={s.score}>{total?Math.round(fraction*100)+'%':'—'}</Text>
  </View>;
}

function Button({label, icon, action}: {label:string; icon?:React.ComponentProps<typeof MaterialIcons>['name']; action:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action}
    style={({pressed})=>[s.button,icon ? s.circle : [s.flex,s.primary],pressed && s.pressed]}>
    {icon?<MaterialIcons name={icon} size={24} color="white"/>:<Text style={[s.action,{color:"white"}]}>{label}</Text>}
  </Pressable>;
}

const name = (speaker?: string | null) => speaker ? speaker[0] + speaker.slice(1).toLowerCase() : '';

function WordingPager({script,transcript}:{script:React.ReactNode;transcript?:React.ReactNode}) {
  const pager=useRef<React.ElementRef<typeof ScrollView>>(null);
  const [width,setWidth]=useState(0);
  const [page,setPage]=useState(0);
  const {motion}=usePreferences();
  if(!transcript)return <ScrollView contentContainerStyle={s.body}>{script}</ScrollView>;
  return <View style={s.flex} onLayout={({nativeEvent:{layout}})=>setWidth(layout.width)}>
    <View style={s.tabs}>
      {['Script','Transcript'].map((label,i)=><Pressable key={label} accessibilityRole="tab"
        accessibilityState={{selected:page===i}} style={[s.flex,s.tab,page===i&&s.selectedTab]}
        onPress={()=>{setPage(i);pager.current?.scrollTo({x:i*width,animated:!motion});}}>
        <Text style={s.action}>{label}</Text>
      </Pressable>)}
    </View>
    <ScrollView style={s.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1}}>
      {width>0&&<ScrollView horizontal pagingEnabled directionalLockEnabled ref={pager} key={width}
        contentOffset={{x:width*page,y:0}} showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({nativeEvent})=>setPage(Math.round(nativeEvent.contentOffset.x/width))}>
        {[script,transcript].map((body,i)=><View key={i} style={[s.body,{width}]}
          accessibilityElementsHidden={i!==page} importantForAccessibility={i===page?'auto':'no-hide-descendants'}>
          {body}
        </View>)}
      </ScrollView>}
    </ScrollView>
  </View>;
}

export default function Report({takes,edition,attempts,prompts,promptCount,visited,elapsed,replays,sample,close,again,savedNotes,atTime,reviseNotes,initialCategory}: Props) {
  const {steps,title} = edition;
  const [notes,setNotes] = useState<Note[]>(() => savedNotes ?? (sample ? sampleNotes :
    prompts.map<Note>(index => ({index,category:'Called line'})).sort((a,b)=>a.index-b.index)));
  const [filter,setFilter] = useState<Category>();
  const [selected,select] = useState<number|undefined>(()=>initialCategory ? notes.find(n=>n.category===initialCategory||Object.values(n.marks??{}).includes(initialCategory))?.index : undefined);
  const [menu,setMenu] = useState(false);
  const [focus,setFocus]=useState(0);

  const [reading,read]=useState(true);
  const [draft,edit]=useState<string>();
  function resetPhrase(){edit(undefined);read(true);setMenu(false);}
  const score=useMemo(()=>attempts?coverage(attempts,notes):undefined,[attempts,notes]);
  const [practice,setPractice] = useState(false);
  const [date] = useState(() => new Date(atTime ?? Date.now()).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}));
  const {width,fontScale} = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.18;
  const counts=useMemo(()=>reviewCounts(attempts??[],notes),[attempts,notes]);
  const stats=attempts?outcomes(attempts):undefined;
  const summary = summarize(steps,visited,prompts,elapsed);

  const rows = notes.filter(n => !filter || n.category === filter || Object.values(n.marks??{}).includes(filter));
  const at = rows.findIndex(n => n.index === selected);
  const note = rows[at];
  const step = note && steps[note.index];
  const actor = [...new Set(steps.filter(t=>t.kind==='actor').map(t=>t.lines[0]?.speaker))].join(', ');
  const scenes = [...new Set(steps.map(t=>t.scene.title))];
  const sceneLabel=scenes.length===1?scenes[0]:scenes.length+' scenes';
  const range=note?.heard&&note.endIndex===undefined?soloRange(steps,note.index,note.heard):undefined;
  const end=note?.endIndex??range?.end??note?.index??0;
  const lines=note?steps.slice(note.index,end+1).flatMap(s=>s.lines):[];
  const script=lines.map(l=>l.text).join(lines[0]?.passage?'\n':' ');
  const parts=useMemo(()=>note?.heard?phrases(script,note.heard):undefined,[script,note?.heard]);
  const [original,replacement]=note?.comparison??[];
  const differences:Phrase[]=parts?.filter(p=>p.changed)??(original?[{script:original,transcript:replacement??'',heard:replacement??'',count:1,changed:true,offset:0}]:[]);
  const detail=reading?undefined:differences[focus];
  function inspect(index:number){if(detail&&index===focus)return resetPhrase();setFocus(index);edit(undefined);read(false);}
  const categories=note?[...new Set(differences.map(p=>highlightFor(note,p)))]:[];
  function annotation(part:Phrase,transcript:boolean){
    const text=transcript?part.transcript:part.script;
    if(!note||!part.changed)return text;
    const category=highlightFor(note,part);
    const label=text.trim() || (transcript?' [missing] ':' [extra] ');
    const active=detail===part;
    const tone=category?colors[category]:undefined;
    return <Text key={part.offset}>{text.trim()?text.match(/^\s*/)?.[0]:null}
      <Text accessibilityRole="button" accessibilityLabel={(category??'Script confirmed')+', '+label}
        onPress={()=>inspect(differences.indexOf(part))} style={{color:active?'#151825':tone??'white',backgroundColor:active?(tone??'#a6f3cb'):tone?tone+'24':'transparent'}}>{label.split(/(\n+)/).map((chunk,i)=>chunk.startsWith('\n')?<Text key={i} style={{backgroundColor:'transparent'}}>{chunk}</Text>:chunk)}</Text>
      {text.trim()?text.match(/\s*$/)?.[0]:null}</Text>;
  }
  const corrected=detail?note?.corrections?.[detail.offset]:undefined;
  const confirmed=detail&&note?.confirmed?.includes(detail.offset);
  const take=note?takes?.get(note.index):undefined;
  const verified=detail&&note?.verified?.includes(detail.offset);
  const difference=note&&detail?highlightFor(note,detail):undefined;
  function correct(value?:string,accept=false){
    if(!note||!detail)return;
    const ids=new Set(note.confirmed);
    const checked=new Set(note.verified);
    checked.delete(detail.offset);
    const corrections={...note.corrections};
    ids.delete(detail.offset);
    delete corrections[detail.offset];
    if(accept){if(!verified)checked.add(detail.offset);}
    else if(value!==undefined)corrections[detail.offset]=value.trim();
    else if(!confirmed)ids.add(detail.offset);
    updateNotes(notes.map(n=>n===note?{...n,confirmed:[...ids],verified:[...checked],corrections}:n));
    edit(undefined);
  }

  function open(index?:number) {
    select(index);
    setFocus(0);resetPhrase();
    setMenu(false);
  }
  function updateNotes(next:Note[]){
    setNotes(next);
    reviseNotes?.(next);
  }
  function revise(category?:Category) {
    setFilter(undefined);
    if (!note) { setFilter(category); open(); return; }
    if(detail&&category){
      updateNotes(notes.map(n=>n===note?{...n,marks:{...n.marks,[detail.offset]:category}}:n));
      setMenu(false);
      return;
    }
    if (!category) {
      updateNotes(notes.filter(n=>n!==note));
      open();
    } else {
      updateNotes(notes.map(n=>n===note ? {...n,category} : n));
      open(note.index);
    }
  }
  if (practice && step) {
    const finish = () => setPractice(false);
    return <Player edition={{...edition, handsFree:false, audio:edition.audio?.[note!.index]?{0:edition.audio[note!.index]!}:{}, linesVisible:false, steps:[{...step,lines}]}} index={0} resumed={false}
      prompt={()=>{}} minimize={finish} move={finish}/>;
  }
  const sampleIndex=original?script.indexOf(original):-1;
  function passage(transcript:boolean){
    if(!note||!step)return null;
    return <>
      <Text style={s.meta}>{title} · {step.scene.title}{step.lines[0]?.page?' · p. '+step.lines[0].page:''}</Text>
      {!!differences.length&&<>
        <View style={s.key}>{categories.map(category=>category&&<View key={category} style={s.legend}>
          <View style={[s.swatch,{backgroundColor:colors[category]}]}/>
          <Text style={s.small}>{category}</Text>
        </View>)}</View>
        <Text style={s.small}>Tap a highlight to check the transcript.</Text>
      </>}
      <View style={s.paper}>
        {step.previous&&<><Text style={s.role}>{name(step.previous.speaker)}</Text><Text style={s.copy}>{step.previous.text}</Text></>}
        <Text style={s.role}>{step.lines[0]?.speaker}</Text>
        <Text style={s.copy}>{parts?.some(p=>p.changed)?parts.map(p=>annotation(p,transcript)):sampleIndex>=0&&original?
          <>{script.slice(0,sampleIndex)}{annotation(differences[0]!,false)}{script.slice(sampleIndex+original.length)}</>:
          <Text style={{backgroundColor:note.category==='Called line'?colors['Called line']+'88':'transparent'}}>{transcript?note.heard:script}</Text>}</Text>
      </View>
      {prompts.includes(note.index)&&<Text style={[s.meta,{color:colors['Called line']}]}>Called line · You revealed this line during the run.</Text>}
    </>;
  }
  const rerun = edition.label === 'Cue Run' ? 'Run cues again' : 'Run scene again';
  const total=score?.total??summary.total;
  const covered=score?score.matched+score.confirmed:summary.clean;
  return <Stage cover={edition.cover}>
    <StatusBar barStyle="light-content"/>
    <SafeAreaView style={s.page}>
      <View style={s.row}>
        <Button label={detail?'Back to script':note?'Back to report':'Close'} icon={note?'chevron-left':'close'} action={detail?resetPhrase:note?()=>open():close}/>
        <Text accessibilityRole="header" style={[s.action,s.flex]}>{note?'Line Notes':'Rehearsal Report'}</Text>
        {note ? <Button label="Edit note" icon="more-horiz" action={()=>{edit(undefined);setMenu(!menu);}}/> :
          <Button label="Filter notes" icon="filter-list" action={()=>setMenu(!menu)}/>}
      </View>
      {menu ? <ScrollView style={s.menu}>
        {!note && <Button label="All notes" action={()=>revise()}/>}
        {detail&&<Text style={s.meta}>Choose a label for these words only.</Text>}
        {(Object.keys(colors) as Category[]).filter(k=>note || notes.some(n=>n.category===k||Object.values(n.marks??{}).includes(k))).map(k=>
          <Pressable key={k} accessibilityRole="button" style={s.option} onPress={()=>revise(k)}>
            <Text style={[s.action,{color:'#191918',backgroundColor:colors[k],padding:8,borderRadius:8}]}>{k}</Text>
          </Pressable>)}
        {note && !detail && <Button label="Dismiss note" action={()=>revise()}/>}
        <Button label="Cancel" action={()=>setMenu(false)}/>
      </ScrollView> : note && step ? <>
        <KeyboardAvoidingView style={s.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
        {take&&take.text===note.heard&&<TakeReplay audio={take.audio}/>}
        <WordingPager key={note.index} script={passage(false)} transcript={note.heard&&passage(true)}/>
        {detail&&<View style={[s.detail,draft!==undefined&&{maxHeight:'85%'}]}>
          <View style={s.row}>
            <Text accessibilityLiveRegion="polite" style={[s.kind,s.flex,difference&&{color:colors[difference]}]}>{confirmed?'Script confirmed':corrected!==undefined?'Your correction':difference+(verified?' · confirmed':' · check')}</Text>
            <Button label="Close comparison" icon="close" action={resetPhrase}/>
          </View>
          <ScrollView key={detail.offset} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:9,paddingBottom:6}}>
            {draft===undefined?<>{[
              ['Script',detail.script.trim()||'Nothing here'],
              ['Transcript',detail.heard||'No words recognized'],
              ...(confirmed||corrected!==undefined?[['You said',confirmed?(detail.script.trim()||'No added words'):(corrected||'No words')]]:[])
            ].map(([label,value])=><View key={label} style={compact?undefined:s.pair}>
              <Text style={[s.pairLabel,{color:label==='Transcript'?'#ffd399':'#99eed9'}]}>{label}</Text>
              <Text style={[s.answer,!compact&&s.flex]}>{value}</Text>
            </View>)}
            {!sample&&<View style={s.row}>
              <Button label={confirmed?'Undo':'I said the script'} action={()=>correct()}/>
              <Button label={verified?'Undo':'Transcript correct'} action={()=>correct(undefined,true)}/>
              <Button icon="edit" label="Edit transcript" action={()=>edit(corrected??detail.heard)}/>
            </View>}
            </>:<>
              <TextInput autoFocus multiline accessibilityLabel="What you said" style={s.input} value={draft} onChangeText={edit}/>
              <View style={s.row}><Button label="Cancel" action={()=>edit(undefined)}/><Button label="Save wording" action={()=>correct(draft)}/></View>
            </>}
          </ScrollView>
        </View>}
        </KeyboardAvoidingView>
        {!detail&&rows.length>1&&<Text style={[s.small,s.center]}>{at+1} of {rows.length} notes</Text>}
        {!detail&&<View style={s.row}>
          {rows.length>1&&<Button label="Previous note" icon="chevron-left" action={()=>open(rows[(at+rows.length-1)%rows.length]?.index)}/>}
          <Button label="Practice with cue" action={()=>setPractice(true)}/>
          {rows.length>1&&<Button label="Next note" icon="chevron-right" action={()=>open(rows[(at+1)%rows.length]?.index)}/>}
        </View>}
      </> : <>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
          <View style={[s.row,{gap:17}]}>
            <Art cover={edition.cover} style={s.cover}/>
            <View style={s.flex}>
              <Text style={s.show}>{title}</Text>
              <Text style={s.meta}>{actor} · {sceneLabel}</Text>
              <Text style={s.small}>{edition.label} · {date}{sample?' · Sample':''}</Text>
            </View>
          </View>
          <View style={s.stats}>
            <View style={[s.row,compact&&s.column]}>
              <ScoreRing covered={covered} total={total}/>
              <View style={compact?undefined:s.flex}>
                <Text style={s.title}>{stats?'Word coverage':'Prompt-free turns'}</Text>
                <Text style={s.small}>{total?covered+' of '+total+(stats?' words matched':' turns without help'):'No speech transcribed'}</Text>
              </View>
            </View>
            {stats&&<Text style={s.small}>{stats.recorded===stats.total?'':stats.recorded+' of '+stats.total+' attempts transcribed. '}{counts.pending?'Review highlighted words to correct misheard speech.':'Coverage includes your corrections.'}</Text>}
            <View style={[s.row,{justifyContent:'space-between',flexWrap:'wrap',marginTop:8}]}>
              {[[summary.time,'Active time'],[promptCount??prompts.length,'Prompts'],[replays,'Cue replays']].map(([num,label])=>
                <View key={label}><Text style={s.title}>{num}</Text><Text style={s.small}>{label}</Text></View>)}
            </View>
          </View>
          <View style={s.row}>
            <Text accessibilityRole="header" style={[s.heading,s.flex]}>Line notes</Text>
          </View>
          {rows.length>1&&!filter&&!!(counts.pending+counts.wording+counts.recognition)&&<Text style={s.small}>{[
            counts.pending && counts.pending+' to check',
            counts.wording && counts.wording+' confirmed',
            counts.recognition && counts.recognition+' misheard',
          ].filter(Boolean).join(' · ')}</Text>}
          {filter && <Pressable accessibilityRole="button" onPress={()=>setFilter(undefined)} style={s.option}><Text style={s.action}>{filter} · Clear filter</Text></Pressable>}
          {rows.map(n=>{
            const review=reviewCounts(attempts??[],[n]);
            const status=review.pending?review.pending+(review.pending===1?' phrase to check':' phrases to check'):review.wording?review.wording+' confirmed':review.recognition?'Transcription corrected':n.category;
            return <Pressable key={n.index} accessibilityRole="button" style={[s.row,s.item]} onPress={()=>open(n.index)}>
            <View style={s.flex}>
              <View style={s.legend}><View style={[s.swatch,{backgroundColor:colors[n.category]}]}/><Text style={s.small}>{steps[n.index]?.scene.title} · {status}</Text></View>
              <Text numberOfLines={2} style={s.preview}>{steps[n.index]?.lines.map(l=>l.text).join(' ')}</Text>
            </View>
            <MaterialIcons name="chevron-right" color="white" size={24}/>
          </Pressable>})}
          {!rows.length && <Text style={s.meta}>{filter?'No notes match this filter.':'No line notes recorded.'}</Text>}
        </ScrollView>
        <View style={s.row}>
          {!!rows.length && <Button label="Review notes" action={()=>open(rows[0]?.index)}/>}
          <Button label={rerun} icon={rows.length?'replay':undefined} action={again}/>
        </View>
      </>}
    </SafeAreaView>
  </Stage>;
}

const s = StyleSheet.create({
  flex:{flex:1},
  page:{flex:1,paddingHorizontal:21,paddingVertical:8,gap:10},
  primary:{backgroundColor:'#ffffff22',borderColor:'#ffffff40',borderWidth:1,paddingHorizontal:10},
  show:{fontWeight:'700',fontSize:23,color:'white'},
  preview:{marginTop:6,fontSize:17,lineHeight:24,color:'white'},
  tabs:{flexDirection:'row',borderRadius:24,padding:3,backgroundColor:'#00000036',marginTop:8},
  tab:{minHeight:44,justifyContent:'center',borderRadius:22},
  selectedTab:{backgroundColor:'#ffffff30'},
  body:{paddingVertical:18,gap:8},
  row:{flexDirection:'row',alignItems:'center',gap:12},
  column:{flexDirection:'column',alignItems:'flex-start'},
  stats:{paddingVertical:20,marginVertical:12,borderColor:'#ffffff38',borderTopWidth:1,borderBottomWidth:1,gap:8},
  ring:{width:132,height:132,alignItems:'center',justifyContent:'center',paddingHorizontal:16},
  score:{fontSize:34,fontWeight:'700',color:'#85f6d1',fontVariant:['tabular-nums']},
  cover:{width:64,height:90,borderRadius:5},
  button:{minHeight:52,padding:6,borderRadius:32,alignItems:'center',justifyContent:'center'},
  pressed:{opacity:.65},
  circle:{minWidth:48,minHeight:48,backgroundColor:'#ffffff24'},
  icon:{color:'white',fontSize:27},
  action:{color:'white',fontSize:17,fontWeight:'600',textAlign:'center',letterSpacing:-.4},
  heading:{color:'white',fontSize:28,fontWeight:'700',letterSpacing:-.8},
  title:{color:'white',fontSize:20,fontWeight:'700',letterSpacing:-.55},
  meta:{color:'#ffffffed',fontSize:16,fontWeight:'500',marginTop:5},
  small:{color:'#ffffffcf',fontSize:15,lineHeight:21,marginTop:4},
  time:{marginTop:20},
  center:{textAlign:'center'},
  line:{height:2,borderRadius:1,backgroundColor:'white',marginVertical:2},
  item:{paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#ffffff38'},
  paper:{paddingVertical:18,gap:12,borderTopWidth:1,borderColor:'#ffffff38',marginTop:12},
  role:{textAlign:'center',fontWeight:'700',fontSize:16,letterSpacing:0.6,color:'#ffffffde',marginTop:6},
  copy:{fontSize:18,lineHeight:29,color:'white'},
  key:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4},
  legend:{flexDirection:'row',alignItems:'center',gap:5},
  swatch:{height:12,width:18,borderRadius:3,marginTop:4},
  detail:{maxHeight:'44%',paddingHorizontal:14,paddingBottom:10,borderRadius:20,backgroundColor:'#151a2b',borderWidth:1,borderColor:'#ffffff36'},
  pair:{flexDirection:'row',gap:10,alignItems:'baseline'},
  pairLabel:{width:83,fontSize:15,fontWeight:'600'},
  kind:{color:'white',fontSize:16,fontWeight:'600'},
  input:{fontSize:17,lineHeight:24,color:'white',backgroundColor:'#ffffff18',padding:12,borderRadius:12,minHeight:64},
  answer:{fontSize:17,lineHeight:24,color:'white'},
  menu:{backgroundColor:'#181b29',borderRadius:24,paddingHorizontal:14,flexGrow:0},
  option:{minHeight:52,justifyContent:'center'},
});
