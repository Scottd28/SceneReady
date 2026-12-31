import { Art, Lens, Stage } from './Artwork';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { preview } from './edition';

type Props = {
  edition: typeof preview;
  index: number;
  resumed: boolean;
  onReplay?: () => void;
  onElapsed?: (ms: number) => void;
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

export default function Player({edition, index, resumed, move, prompt, minimize, onReplay, onElapsed}: Props) {
  const [paused, pause] = useState(resumed);
  const [menu, options] = useState(false);
  const [peek, reveal] = useState(false);
  const [visible, showLines] = useState(edition.linesVisible);
  const [simulation, simulate] = useState(false);
  const [replaying, replay] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const {steps, label} = edition;
  const current = steps[index]!;
  const mine = current.kind === 'actor';
  const cue = mine ? current.previous : current.lines[0];
  const speaker = cue?.speaker ? role(cue.speaker) : cue ? 'Stage direction' : '';
  const response = current.lines.map(line => line.text).join('\n');
  const recording = simulation && !paused && mine && !replaying;
  const adjacent = (offset: number) => {
    const step = steps[index + offset];
    if (!step || step.scene.id !== current.scene.id) return '';
    const line = step.kind === 'actor' ? step.previous : step.lines[0];
    return line?.id === cue?.id ? '' : line?.text;
  };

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
    simulate(false);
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
    simulate(false);
    reveal(false);
    replay(false);
    options(false);
    pause(false);
    if(position===steps.length) flushTime();
    move(position);
  }

  function repeat() {
    if (!cue) return;
    onReplay?.();
    replay(true);
    reveal(false);
    scroll.current?.scrollTo({y: 0, animated: false});
    AccessibilityInfo.announceForAccessibility(speaker + '. ' + cue.text);
  }

  return <Stage cover={edition.cover}>
    <StatusBar barStyle="light-content"/>
    <SafeAreaView style={[s.fill,{paddingHorizontal:28}]}>
      <View style={s.fill} accessibilityElementsHidden={menu} importantForAccessibility={menu ? 'no-hide-descendants' : 'auto'}>
        <Control name="Minimize" action={minimize}><View style={s.handle}/></Control>
        <View style={s.row}>
          <Art cover={edition.cover} style={s.cover}/>
          <View style={s.flex}>
            <Text style={s.title}>{edition.title}</Text>
            <View style={s.details}>
              <Text style={s.subtitle}>{current.scene.title}</Text>
              {recording && <Text accessibilityLiveRegion="polite" style={s.meta}>
                <Text style={s.red}>● </Text>Recording preview · microphone off
              </Text>}
            </View>
          </View>
          <Control name="Rehearsal options" action={() => { pause(true); options(true); }}>
            <View style={[s.glass, s.settings]}><Lens/>
              {[4,11].map(x => <View key={x} style={s.slider}><View style={[s.knob,{left:x}]}/></View>)}
            </View>
          </Control>
        </View>
        <ScrollView key={index} ref={scroll} style={s.flex} contentContainerStyle={s.script}>
          <Text accessible={false} importantForAccessibility="no" numberOfLines={1} style={s.ghost}>{adjacent(-1)}</Text>
          <View style={mine && (visible || peek) && !replaying ? s.dim : undefined}>
            {!!speaker && <Text style={s.speaker}>{speaker}</Text>}
            <Text accessibilityLiveRegion="polite" style={s.cue}>{cue?.text ?? (current.switchFrom ? 'Switch roles' : 'You start')}</Text>
          </View>
          {mine && !replaying && <View style={s.actor}>
            <Text style={s.title}>{role(current.lines[0]!.speaker!)}</Text>
            {visible ? <Text style={s.answer}>{response}</Text> :
              <Pressable accessibilityRole="button" accessibilityLabel={peek ? response + '. Hide my line' : 'Reveal my line'}
                onPress={() => { if (!peek) prompt(); reveal(!peek); }}>
                {peek ? <Text style={s.answer}>{response}</Text> :
                  <View style={[s.glass,s.dots,recording && s.active]}><Lens/>
                    {[1,2,3].map(i => <View key={i} style={s.dot}/>)}
                  </View>}
              </Pressable>}
          </View>}
          <Text accessible={false} importantForAccessibility="no" numberOfLines={1} style={s.ghost}>{adjacent(1)}</Text>
        </ScrollView>
        <View style={s.track}><View style={[s.progress,{width: `${100*(index+.5)/steps.length}%`}]}/></View>
        <View style={s.between}>
          <Text style={s.meta}>{paused ? 'Paused' : replaying ? 'Replay cue' : label}</Text>
          <Text style={s.meta}>{index+1} of {steps.length}</Text>
        </View>
        <View style={s.controls}>
          {cue ? <Control name="Replay cue" action={repeat}><Skip back/></Control> : <View style={s.control}/>}
          <Control name={paused ? 'Resume' : 'Pause'} action={() => paused ? pause(false) : stop()}>
            {paused ? <View style={[s.triangle,{transform:[{scale:1.45}]}]}/> :
              <View style={s.row}><View style={s.bar}/><View style={s.bar}/></View>}
          </Control>
          <Control name={replaying && mine ? 'Return to response' : index+1 === steps.length ? 'Finish' : 'Next'}
            action={() => go(replaying && mine ? index : index+1)}><Skip/></Control>
        </View>
      </View>
      {menu && <View accessibilityViewIsModal style={s.overlay}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => options(false)}/>
        <ScrollView style={s.menu}>
          <Text accessibilityRole="header" style={s.menuTitle}>Practice options</Text>
          <Text style={s.menuNote}>Recording is a visual preview only. No audio is captured.</Text>
          {([
            [simulation ? 'Stop recording preview' : 'Preview recording', () => {simulate(!simulation); pause(false); options(false);}],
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
  red:{color:'#ff786e'},
  glass:{alignItems:'center',justifyContent:'center',borderRadius:28},
  settings:{width:44,height:44,gap:5},
  slider:{height:2,width:18,backgroundColor:'white',justifyContent:'center'},
  knob:{width:4,height:6,backgroundColor:'white',borderRadius:2},
  script:{paddingVertical:8,gap:26},
  ghost:{color:'#ffffff18',fontWeight:'700',fontSize:25,textShadowColor:'#ffffff55',textShadowRadius:6,marginVertical:7},
  dim:{opacity:.72},
  speaker:{fontWeight:'600',fontSize:16,color:'#ffffffdf',marginBottom:7},
  cue:{color:'white',fontSize:32,fontWeight:'700',letterSpacing:-1.1},
  actor:{alignItems:'flex-end',gap:12},
  answer:{textAlign:'right',color:'white',fontSize:27,fontWeight:'700',letterSpacing:-.85},
  dots:{width:90,height:48,flexDirection:'row',gap:8},
  dot:{height:9,width:9,borderRadius:5,backgroundColor:'white'},
  active:{borderColor:'#ff837b',borderWidth:2,shadowColor:'#ff625c',shadowOpacity:.75,shadowRadius:9,shadowOffset:{width:0,height:0}},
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
