import { usePreferences } from './preferences';
import { Art, Lens, Stage } from './Artwork';
import { memo, useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, sampleNotes, summarize, tint, type Category, type Note } from './reportData';
import type { preview } from './edition';
import Player from './Player';

type Props = {
  edition: typeof preview;
  prompts: number[];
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

const Ring = memo(function Ring({value}: {value: number | null}) {
  const {motion}=usePreferences();
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled || reduce || motion) return;
      const start = performance.now();
      function draw() {
        const p = Math.min(1, (performance.now()-start)/700);
        setProgress(1 - (1-p)**3);
        if (p < 1) frame = requestAnimationFrame(draw);
      }
      draw();
    });
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [motion]);
  const percent = value === null ? '—' : Math.round(value*100)+'%';
  return <View accessible accessibilityLabel={percent} style={s.ring}>
    <View style={s.track}/>
    {value !== null && Array.from({length: 121}, (_,i) =>
      i/120 <= value*progress && <View key={i} style={[StyleSheet.absoluteFill,
        {transform:[{rotate: i*3+'deg'}]}]}>
        <View style={[s.segment,{backgroundColor:tint(value === 1 ? 1 : i/120)}]}/>
      </View>)}
    <Text allowFontScaling={false} style={[s.score,{color:tint(value ?? 0)}]}>{percent}</Text>
  </View>;
});

function Button({label, icon, action}: {label:string; icon?:string; action:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action}
    style={({pressed})=>[s.button,icon ? s.circle : s.flex,pressed && s.pressed]}><Lens/>
    <Text style={icon ? s.icon : s.action}>{icon ?? label}</Text>
  </Pressable>;
}

const name = (speaker?: string | null) => speaker ? speaker[0] + speaker.slice(1).toLowerCase() : '';

export default function Report({edition,prompts,visited,elapsed,replays,sample,close,again,savedNotes,atTime,reviseNotes,initialCategory}: Props) {
  const {steps,title} = edition;
  const [notes,setNotes] = useState<Note[]>(() => savedNotes ?? (sample ? sampleNotes :
    prompts.map<Note>(index => ({index,category:'Called line'})).sort((a,b)=>a.index-b.index)));
  const [filter,setFilter] = useState<Category>();
  const [selected,select] = useState<number|undefined>(()=>initialCategory ? notes.find(n=>n.category===initialCategory)?.index : undefined);
  const [menu,setMenu] = useState(false);
  const [heard,setHeard] = useState(false);
  const [practice,setPractice] = useState(false);
  const [date] = useState(() => new Date(atTime ?? Date.now()).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}));
  const {width,fontScale} = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.18;
  const summary = summarize(steps,visited,prompts,elapsed);
  const rows = notes.filter(n => !filter || n.category === filter);
  const at = rows.findIndex(n => n.index === selected);
  const note = rows[at];
  const step = note && steps[note.index];
  const actor = [...new Set(steps.filter(t=>t.kind==='actor').map(t=>t.lines[0]?.speaker))].join(', ');
  const scenes = [...new Set(steps.map(t=>t.scene.title))];
  const script = step?.lines.map(l=>l.text).join(' ') ?? '';
  const [original,replacement] = note?.comparison ?? [];
  const [before,after] = original ? script.split(original) : [script,''];

  function open(index?:number) {
    select(index);
    setHeard(false);
    setMenu(false);
  }
  function updateNotes(next:Note[]){
    setNotes(next);
    reviseNotes?.(next);
  }
  function revise(category?:Category) {
    setFilter(undefined);
    if (!note) { setFilter(category); open(); return; }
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
    return <Player edition={{...edition, linesVisible:false, steps:[step]}} index={0} resumed={false}
      prompt={()=>{}} minimize={finish} move={finish}/>;
  }
  const rerun = edition.label === 'Cue Run' ? 'Run cues again' : 'Run scene again';
  return <Stage cover={edition.cover}>
    <StatusBar barStyle="light-content"/>
    <SafeAreaView style={s.page}>
      <View style={s.row}>
        <Button label={note?'Back to report':'Close'} icon={note?'‹':'×'} action={note?()=>open():close}/>
        <Text accessibilityRole="header" style={[s.action,s.flex]}>{note?'Line Notes':'Rehearsal Report'}</Text>
        {note ? <Button label="Edit note" icon="⋯" action={()=>setMenu(!menu)}/> :
          <Text style={s.small}>{sample?'Sample':'          '}</Text>}
      </View>
      {menu ? <ScrollView style={s.menu}>
        {!note && <Button label="All notes" action={()=>revise()}/>}
        {(Object.keys(colors) as Category[]).filter(k=>note || notes.some(n=>n.category===k)).map(k=>
          <Pressable key={k} accessibilityRole="button" style={s.option} onPress={()=>revise(k)}>
            <Text style={[s.action,{color:colors[k]}]}>{k}</Text>
          </Pressable>)}
        {note && <Button label="Dismiss note" action={()=>revise()}/>}
        <Button label="Cancel" action={()=>setMenu(false)}/>
      </ScrollView> : note && step ? <>
        <ScrollView key={note.index} contentContainerStyle={s.body}>
          <Text accessibilityLiveRegion="polite" style={s.heading}>{note.category}</Text>
          <Text style={s.small}>{title} · {step.scene.title} · Turn {note.index+1}
            {step.lines[0]?.page ? ' · p. '+step.lines[0].page : ''}</Text>
          <View style={s.passage}>
            {step.previous && <Text style={s.meta}>{name(step.previous.speaker)}</Text>}
            <Text style={s.cue}>{step.previous?.text ?? (step.switchFrom ? 'Switch roles' : 'You start')}</Text>
          </View>
          <View style={s.passage}>
            <Text style={[s.meta,s.right]}>{step.lines[0]?.speaker} · {heard?'Heard':'Script'}{sample?' · Sample':''}</Text>
            <Text style={s.answer}>{before}{original && <Text style={{color:colors[note.category],backgroundColor:colors[note.category]+'36'}}>{heard?replacement:original}</Text>}{after}</Text>
            {original ? <Pressable accessibilityRole="button" style={s.option} onPress={()=>setHeard(!heard)}>
              <Text style={[s.meta,s.right]}>{heard?'Show script':'Show what I said'}</Text>
            </Pressable> : <Text style={[s.meta,s.right]}>You revealed this line during the run.</Text>}
          </View>
        </ScrollView>
        <Text style={[s.small,s.center]}>{at+1} of {rows.length}</Text>
        <View style={s.row}>
          <Button label="Previous note" icon="‹" action={()=>open(rows[(at+rows.length-1)%rows.length]?.index)}/>
          <Button label="Practice with cue" action={()=>setPractice(true)}/>
          <Button label="Next note" icon="›" action={()=>open(rows[(at+1)%rows.length]?.index)}/>
        </View>
      </> : <>
        <ScrollView contentContainerStyle={s.body}>
          <View style={s.row}>
            <Art cover={edition.cover} style={s.cover}/>
            <View style={s.flex}>
              <Text style={s.title}>{title}</Text>
              <Text style={s.meta}>{actor} · {scenes.length===1 ? scenes[0] : scenes.join(' · ')}</Text>
              <Text style={s.small}>{edition.label} · {sample ? 'Dec 29, 2026' : date}</Text>
            </View>
          </View>
          <View style={[s.stats,compact && s.column]}>
            <Ring value={summary.portion}/>
            <View style={!compact && s.flex}>
              <Text style={s.title}>Off-book score</Text>
              <Text style={s.small}>{summary.clean} of {summary.total} without a prompt</Text>
              <Text style={[s.meta,s.time]}>◷  {summary.time} active</Text>
              <Text style={s.meta}>↺  {replays} cue replay{replays===1?'':'s'}</Text>
            </View>
          </View>
          <View style={s.row}>
            <Text style={[s.heading,s.flex]}>Line notes</Text>
            <Pressable accessibilityLabel="Filter notes" accessibilityRole="button" style={[s.button,s.circle]} onPress={()=>setMenu(true)}><Lens/>
              {[18,12,6].map(w=><View key={w} style={[s.line,{width:w}]}/>)}
            </Pressable>
          </View>
          {filter && <Text style={s.meta}>{filter}</Text>}
          {rows.map(n=><Pressable key={n.index} accessibilityRole="button" style={[s.row,s.item]} onPress={()=>open(n.index)}>
            <View style={s.flex}>
              <Text numberOfLines={2} style={s.title}>{sample ? ['…since arrived but hither.','She took the ring of me.','What means this lady?'][n.index] : steps[n.index]?.lines[0]?.text}</Text>
              <Text style={s.meta}><Text style={{color:colors[n.category]}}>● </Text>{n.category}</Text>
            </View>
            <Text style={s.icon}>›</Text>
          </Pressable>)}
          {!rows.length && <Text style={s.meta}>No passages flagged.</Text>}
        </ScrollView>
        <View style={s.row}>
          {!!rows.length && <Button label="Review notes" action={()=>open(rows[0]?.index)}/>}
          <Button label={rerun} icon={rows.length?'↺':undefined} action={again}/>
        </View>
      </>}
    </SafeAreaView>
  </Stage>;
}

const s = StyleSheet.create({
  flex:{flex:1},
  page:{flex:1,paddingHorizontal:24,paddingVertical:12,gap:12},
  body:{paddingVertical:18,gap:8},
  row:{flexDirection:'row',alignItems:'center',gap:12},
  column:{flexDirection:'column'},
  stats:{flexDirection:'row',gap:22,alignItems:'center',paddingTop:16,paddingBottom:28,marginBottom:12,borderBottomWidth:1,borderColor:'#ffffff40'},
  ring:{width:150,height:150,alignItems:'center',justifyContent:'center'},
  track:{...StyleSheet.absoluteFill,borderRadius:75,borderWidth:12,borderColor:'#ffffff29'},
  segment:{width:12,height:12,borderRadius:6,alignSelf:'center'},
  score:{fontWeight:'700',fontSize:38,letterSpacing:-1.3},
  cover:{width:50,height:70,borderRadius:5},
  button:{minHeight:52,padding:6,borderRadius:32,alignItems:'center',justifyContent:'center'},
  pressed:{opacity:.65},
  circle:{minWidth:52},
  icon:{color:'white',fontSize:27},
  action:{color:'white',fontSize:17,fontWeight:'600',textAlign:'center',letterSpacing:-.4},
  heading:{color:'white',fontSize:28,fontWeight:'700',letterSpacing:-.8},
  title:{color:'white',fontSize:20,fontWeight:'700',letterSpacing:-.55},
  meta:{color:'#fffffff2',fontSize:16,fontWeight:'500',marginTop:5},
  small:{color:'#ffffffe6',fontSize:14,marginTop:4},
  time:{marginTop:20},
  center:{textAlign:'center'},
  line:{height:2,borderRadius:1,backgroundColor:'white',marginVertical:2},
  item:{paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#ffffff42'},
  passage:{marginTop:36,gap:7},
  cue:{fontSize:22,color:'#fffffff0',fontWeight:'500',letterSpacing:-.45},
  answer:{fontSize:26,color:'white',fontWeight:'700',textAlign:'right',letterSpacing:-.7},
  right:{textAlign:'right'},
  menu:{backgroundColor:'#1c2956ef',borderRadius:24,paddingHorizontal:14,flexGrow:0},
  option:{minHeight:52,justifyContent:'center'},
});
