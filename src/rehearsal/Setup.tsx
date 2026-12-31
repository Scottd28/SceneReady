import { usePreferences, rehearsalDefaults } from './preferences';
import { useEffect, useState } from 'react';
import { AppState, Image, Platform, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Art, palettes, type Cover } from './Artwork';
import { RoleList, samples, voiceIndex } from './Cast';
import type { Show } from './importScript';
import type { preview } from './edition';
import { plan } from './plan';
import { scales, scope, type Settings } from './settings';

const icons = [
  require('../../assets/setup/0.png'), require('../../assets/setup/1.png'),
  require('../../assets/setup/2.png'), require('../../assets/setup/3.png'),
  require('../../assets/setup/4.png'), require('../../assets/setup/5.png'),
  require('../../assets/setup/6.png'), require('../../assets/setup/7.png'),
];

type Props = {
  show: Show;
  cover: Cover;
  close: () => void;
  save: (show: Show) => void;
  start: (edition: typeof preview) => void;
};
type Sheet = 'scope' | 'roles' | 'advance';

function Sample({source, speed, delay, end}: {
  source:number; speed:number; delay:number; end:(playing:boolean)=>void;
}) {
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  useEffect(()=>{
    const timer = setTimeout(()=>{
      player.setPlaybackRate(speed);
      player.play();
    }, delay*1000);
    const sub = AppState.addEventListener('change', state=>{
      if(state !== 'active') end(false);
    });
    return ()=>{ clearTimeout(timer); sub.remove(); };
  },[player,speed,delay,end]);
  useEffect(()=>{
    if(status.didJustFinish || status.playbackState==='error') end(false);
  },[status.didJustFinish,status.playbackState,end]);
  return <Text accessibilityLiveRegion="polite" style={s.detail}>
    {status.playing ? 'Playing sample at '+speed+'×' : 'Cue in '+delay+' s…'}
  </Text>;
}

export default function Setup({show,cover,close,save,start}:Props) {
  const {motion}=usePreferences();
  const [prefs,setPrefs] = useState(()=>show.settings ?? rehearsalDefaults());
  const [sheet,open] = useState<Sheet>();
  const [roles,choose] = useState(show.roles);
  const [notice,announce] = useState('');
  const [playing,play] = useState(false);
  const {width,fontScale} = useWindowDimensions();
  const stack = width/fontScale < 355;
  const accent = typeof cover==='number' ? '#203a72' : palettes[show.palette]![0];
  const names = [...new Set(show.scenes.flatMap(scene=>scene.lines.flatMap(l=>l.speaker?[l.speaker]:[])))];
  const support = names.find(n=>!show.roles.includes(n));
  const sample = samples[support ? voiceIndex(show,names,support) : 1];
  const {available,selected} = scope(show.scenes,show.roles,prefs.sceneId);
  const {cue,lines,directions,speed,delay} = prefs;
  const mode = cue ? 'Cue Run' : 'Full Scene';

  function change(update:Partial<Settings>) {
    play(false);
    announce('');
    setPrefs(old=>({...old,...update}));
  }
  function present(next:Sheet) {
    play(false);
    choose(show.roles);
    open(next);
  }
  function saveRoles() {
    const next = scope(show.scenes,roles,selected?.id).selected;
    change({sceneId:next?.id});
    if(!cue && next && selected?.id!==next.id) announce('Scene changed to '+next.title+' for your roles.');
    save({...show,roles});
    open(undefined);
  }
  function begin() {
    if(!selected) return;
    play(false);
    const settings = {...prefs,sceneId:selected.id};
    const steps = plan(show.scenes,show.roles,cue?{kind:'cue'}:{kind:'full',sceneId:selected.id},directions);
    save({...show,settings});
    start({showId:show.id,title:show.title,cover,label:mode,steps,linesVisible:lines});
  }

  function icon(index:number,color=accent) {
    return <Image accessible={false} source={icons[index]} style={{width:21,height:21,tintColor:color}}/>;
  }
  function picker(key:Sheet,label:string,value:string) {
    return <Pressable accessibilityRole="button" style={[s.row,stack && s.stack]} onPress={()=>present(key)}>
      <View style={s.inline}>{icon(key==='scope'?0:1)}<Text style={s.label}>{label}</Text></View>
      <Text style={[s.value,{color:accent}]}>{value}  ›</Text>
    </Pressable>;
  }
  function toggle(key:'lines'|'directions',label:string) {
    const disabled = key==='directions' && cue;
    const checked = !disabled && prefs[key];
    return <Pressable style={[s.row,disabled && s.disabled]} accessibilityRole="switch"
      accessibilityState={{checked,disabled}} disabled={disabled} accessibilityLabel={label}
      onPress={()=>change({[key]:!checked})}>
      {icon(key==='lines'?2:3)}
      <Text style={[s.label,s.flex]}>{label}</Text>
      <Switch pointerEvents="none" accessible={false} value={checked} disabled={disabled} trackColor={{true:accent}}/>
    </Pressable>;
  }
  function timing(key:'speed'|'delay',label:string) {
    const values = scales[key];
    const index = values.indexOf(prefs[key]);
    return <View style={[s.row,stack && s.stack]}>
      <View style={s.inline}>{icon(key==='speed'?4:5)}<Text style={s.label}>{label}</Text></View>
      <View style={s.inline}>
        <Text accessibilityLiveRegion="polite" style={s.detail}>{prefs[key]}{key==='speed'?'×':' s'}</Text>
        <View style={s.stepper}>{[-1,1].map(delta=>{
          const next = values[index+delta];
          return <Pressable key={delta} accessibilityRole="button"
            accessibilityLabel={(delta<0?'Decrease ':'Increase ')+label.toLowerCase()}
            disabled={next===undefined} onPress={()=>change({[key]:next})}
            style={({pressed})=>[s.tap,next===undefined && s.disabled,pressed && s.pressed]}>
            <Text style={[s.sign,{color:accent}]}>{delta<0?'−':'+'}</Text>
          </Pressable>;
        })}</View>
      </View>
    </View>;
  }
  const heading = sheet==='roles'?'Your roles':sheet==='advance'?'Advancement':cue?'Included scenes':'Choose a scene';
  return <SafeAreaView style={[s.flex,{backgroundColor:accent}]} edges={['top']}>
    <StatusBar barStyle="light-content"/>
    <SafeAreaView style={[s.flex,s.paper]} edges={['bottom']}>
      <ScrollView contentContainerStyle={{paddingBottom:12}}>
        <View style={[s.header,{backgroundColor:accent}]}>
          <View style={[s.art,typeof cover!=='number' && {height:215}]}>
             {typeof cover==='number'
              ? <Image accessible={false} source={cover} style={{width:240,height:336}}/>
              : <Art cover={cover} style={{width:'100%',height:'100%'}} back/>}
          </View>
          <Pressable accessibilityLabel="Back" accessibilityRole="button" onPress={close} style={[s.tap,s.back]}>
            <Text style={s.arrow} allowFontScaling={false}>‹</Text>
          </Pressable>
          <Text style={s.production}>{show.title}</Text>
          <Text accessibilityRole="header" style={s.title}>Rehearsal Setup</Text>
        </View>
        <View style={s.body}>
          <View style={s.modes}>
            {['Full Scene','Cue Run'].map((name,i)=>
              <Pressable key={name} accessibilityRole="button" accessibilityState={{selected:name===mode}}
                onPress={()=>change({cue:i===1})} style={[s.mode,name===mode && s.active]}>
                {!stack && icon(6+i,name===mode?accent:'#595858')}
                <Text style={[s.strong,{color:name===mode?accent:'#595858'}]}>{name}</Text>
              </Pressable>)}
          </View>
          {cue && <Text style={s.help}>Hear only the last cue before each turn. Stage directions are skipped.</Text>}
          {picker('scope',cue?'My cues':'Scene',cue?(available.length===1?'1 scene':'All '+available.length+' scenes'):selected?.title??'Choose a role')}
          {picker('roles','My roles',show.roles.join(', '))}
          {!!notice && <Text accessibilityLiveRegion="polite" style={s.help}>{notice}</Text>}
          <Text accessibilityRole="header" style={s.section}>Script</Text>
          {toggle('lines','Show my lines')}
          {toggle('directions','Read stage directions')}
          <View style={[s.between,stack && s.stack]}>
            <Text accessibilityRole="header" style={s.section}>Cue timing</Text>
            {sample!=null ? <Pressable accessibilityRole="button" style={s.action} onPress={()=>play(!playing)}>
              <Text style={[s.strong,{color:accent}]}>{playing?'■  Stop sample':'▶  Play Sample'}</Text>
            </Pressable> : <Text style={s.help}>Sample unavailable</Text>}
          </View>
          {timing('speed','Voice speed')}
          {timing('delay','Cue delay')}
        </View>
      </ScrollView>
      <View style={s.footer}>
        <View style={s.action}>
          {playing && sample!=null ? <Sample source={sample} speed={speed} delay={delay} end={play}/> :
            <Pressable accessibilityRole="button" onPress={()=>present('advance')} style={s.action}>
              <Text style={s.detail}>Manual advance · Mic off  ⌄</Text>
            </Pressable>}
        </View>
        <Pressable accessibilityRole="button" disabled={!selected} onPress={begin}
          style={({pressed})=>[s.start,{backgroundColor:accent},!selected && s.disabled,pressed && s.pressed]}>
          <Text style={s.startText}>Start {mode}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
    <Modal visible={!!sheet} transparent animationType={motion?"none":"slide"} onRequestClose={()=>open(undefined)}>
      <View style={s.shade}>
        <View style={s.sheet}>
          <View style={s.between}>
            <Text accessibilityRole="header" style={[s.section,s.flex]}>{heading}</Text>
            <Pressable accessibilityRole="button" onPress={()=>open(undefined)} style={s.action}>
              <Text style={{fontSize:17,color:accent}}>{sheet==='roles'?'Cancel':'Done'}</Text>
            </Pressable>
          </View>
          <ScrollView>
            {sheet==='roles' ? <>
              <Text style={s.help}>Saving updates Cast for this production.</Text>
              <RoleList names={names} selected={roles} change={choose} color={accent}/>
            </> : sheet==='advance' ? <>
              <Text style={s.strong}>Manual  ✓</Text>
              <Text style={s.help}>Tap Next turn when you finish speaking. The microphone stays off.</Text>
              <Text style={s.strong}>Automatic</Text>
              <Text style={s.help}>Speech recognition is unavailable in this build.</Text>
            </> : <>
              {cue && <Text style={s.help}>Every scene with your roles is included once, in script order.</Text>}
              {available.map(scene=>cue ?
                <Text key={scene.id} style={[s.label,{paddingVertical:12}]}>{scene.title}</Text> :
                <Pressable key={scene.id} accessibilityRole="radio" accessibilityState={{checked:selected?.id===scene.id}}
                  style={s.row} onPress={()=>{change({sceneId:scene.id});open(undefined);}}>
                  <Text style={[s.label,s.flex]}>{scene.title}</Text>
                  {selected?.id===scene.id && <Text style={{color:accent}}>✓</Text>}
                </Pressable>)}
            </>}
          </ScrollView>
          {sheet==='roles' && <Pressable accessibilityRole="button" disabled={!roles.length} onPress={saveRoles}
            style={[s.start,{backgroundColor:accent},!roles.length && s.disabled]}>
            <Text style={s.startText}>Save roles ({roles.length})</Text>
          </Pressable>}
        </View>
      </View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  flex:{flex:1},paper:{backgroundColor:'#fcfaf5'},
  header:{paddingHorizontal:21,paddingTop:8,paddingBottom:14,overflow:'hidden'},
  art:{position:'absolute',width:240,height:336,right:-26,bottom:-24,opacity:.5},
  production:{fontFamily:Platform.OS==='ios'?'Georgia':'serif',fontSize:19,color:'#fff1d4',marginTop:8,marginBottom:3},
  title:{fontSize:33,fontWeight:'700',letterSpacing:-1.2,color:'#fff1d4'},
  tap:{width:46,minHeight:44,alignItems:'center',justifyContent:'center'},
  back:{backgroundColor:'#ffffff20',borderColor:'#ffffff66',borderWidth:1,borderRadius:24},
  arrow:{fontSize:36,lineHeight:37,color:'#fff1d4'},
  body:{paddingHorizontal:21,paddingTop:12},
  modes:{flexDirection:'row',backgroundColor:'#19191911',borderRadius:28,padding:3,marginBottom:7},
  mode:{flex:1,flexDirection:'row',gap:7,alignItems:'center',justifyContent:'center',minHeight:44,borderRadius:24},
  active:{backgroundColor:'white',boxShadow:'0 1px 5px #00000020'},
  row:{minHeight:51,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:5,
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#24180038'},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  inline:{flexDirection:'row',alignItems:'center',gap:10},
  stack:{flexDirection:'column',alignItems:'flex-start'},
  label:{color:'#191918',fontSize:17,letterSpacing:-.3},
  value:{flexShrink:1,fontSize:16,textAlign:'right'},
  strong:{fontSize:16,fontWeight:'600',color:'#191918'},
  section:{fontSize:20,fontWeight:'700',color:'#191918',letterSpacing:-.6,marginTop:12,marginBottom:4},
  detail:{fontSize:16,color:'#575755',fontVariant:['tabular-nums']},
  help:{fontSize:15,lineHeight:21,color:'#605e59',paddingVertical:5},
  stepper:{flexDirection:'row',borderRadius:24,backgroundColor:'#1919190e'},
  sign:{fontSize:24},disabled:{opacity:.43},pressed:{opacity:.7},
  footer:{paddingHorizontal:21,paddingBottom:12},action:{minHeight:44,justifyContent:'center',alignItems:'center'},
  start:{borderRadius:32,minHeight:54,padding:12,alignItems:'center',justifyContent:'center'},
  startText:{fontSize:18,fontWeight:'600',color:'white'},
  shade:{flex:1,justifyContent:'flex-end',backgroundColor:'#12121266'},
  sheet:{backgroundColor:'#fcfaf5',maxHeight:'86%',borderTopLeftRadius:28,borderTopRightRadius:28,paddingHorizontal:24,paddingBottom:42,gap:14},
});
