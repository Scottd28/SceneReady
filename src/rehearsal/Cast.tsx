import { usePreferences } from './preferences';
import { useEffect, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Art, palettes, type Cover } from './Artwork';
import type { Show } from './importScript';

export const samples:number[]=require('../../assets/cast-local');
const voices=['Avery','Ellis','Morgan','Jules'];
export function voiceIndex(show:Show, names:string[], name:string){
  const assigned = voices.indexOf(show.voices[name] ?? '');
  return assigned < 0 ? names.indexOf(name) % voices.length : assigned;
}
const waves=[[6,12,22,14,8,16,10,5],[8,16,9,20,14,10,6,12],[5,10,16,8,22,12,18,7],[9,17,10,6,12,22,16,8]];

export function RoleList({names,selected,change,color}:{
  names:string[];selected:string[];change:(roles:string[])=>void;color:string;
}){
  return <View>
    <Text style={s.note}>Select every role you play. You can choose more than one.</Text>
    {names.map(name=>{
      const checked=selected.includes(name);
      return <Pressable key={name} accessibilityRole="checkbox" accessibilityState={{checked}}
        onPress={()=>change(checked?selected.filter(n=>n!==name):[...selected,name])} style={s.row}>
        <Text style={[s.name,s.flex]}>{name}</Text>
        <View style={[s.check,{borderColor:color,backgroundColor:checked?color:'transparent'}]}>
          <Text style={s.white}>{checked?'✓':''}</Text>
        </View>
      </Pressable>;
    })}
  </View>;
}

export default function Cast({show,cover,save,close}:{
  show:Show;cover:Cover;save:(next:Show)=>void;close:()=>void;
}){
  const {motion}=usePreferences();
  const names=[...new Set(show.scenes.flatMap(scene=>scene.lines.flatMap(line=>line.speaker?[line.speaker]:[])))];
  const [search,filter]=useState<string>();
  const [sheet,open]=useState<'roles'|'voice'>();
  const [parts,choose]=useState(show.roles);
  const [person,setPerson]=useState('');
  const [voice,select]=useState('');
  const [active,mark]=useState('');
  const player=useAudioPlayer(null);
  const status=useAudioPlayerStatus(player);
  const accent=typeof cover==='number'?'#203a72':palettes[show.palette]![0];
  const others=names.filter(n=>!show.roles.includes(n) && n.toLowerCase().includes(search?.trim().toLowerCase()??''));
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      if(state!=='active'){player.pause();mark('');}
    });
    return ()=>sub.remove();
  },[player]);
  function stop(){player.pause();mark('');}
  function dismiss(){stop();open(undefined);}
  function commit(){
    save(sheet==='roles'?{...show,roles:parts}:{...show,voices:{...show.voices,[person]:voice}});
    dismiss();
  }
  function row(name:string,option:boolean){
    const preset=option?name:voices[voiceIndex(show,names,name)]!;
    const i=voices.indexOf(preset);
    const source=samples[i];
    const playing=active===name && status.playing;
    return <View style={s.row} key={name}>
      {source!=null && <Pressable accessibilityRole="button" accessibilityLabel={(playing?'Stop ':'Preview ')+preset+(option?'':' for '+name)}
        style={[s.play,{backgroundColor:accent+'16'}]} onPress={()=>{
          stop();
          if(!playing){player.replace(source);player.play();mark(name);}
        }}>
        <Text style={{color:accent,fontSize:17}}>{playing?'■':'▶'}</Text>
      </Pressable>}
      <Pressable style={[s.flex,s.inline,{minHeight:52}]} accessibilityRole={option?'radio':'button'}
        accessibilityState={option?{checked:voice===name}:{}}
        onPress={()=>{
          stop();select(preset);
          if(!option){setPerson(name);open('voice');}
        }}>
        <View style={s.flex}><Text style={s.name}>{name}</Text>
          {!option && <Text style={s.note}>{preset}</Text>}
        </View>
        <View style={[s.inline,{gap:3,opacity:playing?1:.5}]}>
          {waves[i]?.map((height,j)=><View key={j} style={{width:3,height,borderRadius:2,backgroundColor:accent}}/>)}
        </View>
        <Text style={{color:accent,fontSize:23,width:24}}>{option?(voice===name?'✓':''):'›'}</Text>
      </Pressable>
    </View>;
  }
  return <SafeAreaView style={[s.flex,{backgroundColor:accent}]} edges={['top']}>
    <ScrollView style={s.paper} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:54}}>
      <View style={{backgroundColor:accent,padding:22,overflow:'hidden'}}>
        <View style={[StyleSheet.absoluteFill,{left:'40%',opacity:.48}]}>
          <Art cover={cover} style={{width:'100%',height:'100%'}} back/>
        </View>
        <View style={s.inline}>
          <Pressable accessibilityRole="button" style={s.tap} onPress={()=>{stop();close();}}>
            <Text style={s.white}>‹  Library</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={s.tap} onPress={()=>{stop();filter(search===undefined?'':undefined);}}>
            <Text style={s.white}>{search===undefined?'Search':'Done'}</Text>
          </Pressable>
        </View>
        <Text style={[s.white,{marginTop:20}]}>{show.title}</Text>
        <Text accessibilityRole="header" style={[s.heading,{color:'#fff1d4'}]}>Cast</Text>
      </View>
      <View style={s.body}>
        <Pressable accessibilityRole="button" style={s.row} onPress={()=>{stop();choose(show.roles);open('roles');}}>
          <View style={s.flex}><Text style={s.note}>Your roles · {show.roles.length}</Text>
            <Text style={s.name}>{show.roles.join(', ')}</Text></View>
          <Text style={[s.name,{color:accent}]}>Change</Text>
        </Pressable>
        <Text style={[s.name,{marginTop:24}]}>Supporting roles</Text>
        <Text style={s.note}>{samples.length?'Preview a voice or tap a character to change it.':'Voice samples unavailable.'} Cast clips are previews. Reverb uses two English presets. Avery and Morgan share one, Ellis and Jules share the other.</Text>
        {search!==undefined && <TextInput autoFocus accessibilityLabel="Search supporting roles" placeholder="Search characters"
          value={search} onChangeText={value=>{stop();filter(value);}} style={s.search}/>}
        {others.map(name=>row(name,false))}
        {!others.length && <Text style={s.note}>{search?'No matching characters.':'You play every role.'}</Text>}
      </View>
    </ScrollView>
    <Modal visible={!!sheet} transparent animationType={motion?"none":"slide"} onRequestClose={dismiss}>
      <View style={s.shade}>
        <View style={s.sheet}>
          <View style={s.inline}>
            <Text accessibilityRole="header" style={[s.heading,s.flex]}>{sheet==='roles'?'Your roles':person}</Text>
            <Pressable accessibilityRole="button" style={s.tap} onPress={dismiss}><Text style={s.note}>Cancel</Text></Pressable>
          </View>
          <ScrollView>
            {sheet==='roles'?<RoleList names={names} selected={parts} change={choose} color={accent}/>:<>
              <Text style={s.note}>Choose a voice. Multiple characters can share one.</Text>
              {voices.map(name=>row(name,true))}
            </>}
          </ScrollView>
          <Pressable accessibilityRole="button" disabled={!parts.length && sheet==='roles'} onPress={commit}
            style={[s.save,{backgroundColor:accent,opacity:parts.length||sheet==='voice'?1:.45}]}>
            <Text style={s.white}>{sheet==='roles'?(parts.length?'Save roles ('+parts.length+')':'Select at least one role'):'Save voice'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  flex:{flex:1},paper:{backgroundColor:'#fcfaf5'},body:{paddingHorizontal:22,gap:8},
  inline:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
  row:{flexDirection:'row',alignItems:'center',gap:14,minHeight:64,paddingVertical:9,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#cccac3'},
  name:{fontSize:19,fontWeight:'600',color:'#191918'},note:{fontSize:16,color:'#605e59',lineHeight:22},
  heading:{fontSize:34,fontWeight:'700',letterSpacing:-1,color:'#191918'},
  white:{color:'white',fontSize:17,fontWeight:'600'},tap:{minHeight:44,justifyContent:'center'},
  play:{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center'},
  check:{width:27,height:27,borderRadius:8,borderWidth:2,alignItems:'center',justifyContent:'center'},
  search:{backgroundColor:'#eceae4',padding:14,borderRadius:14,fontSize:17,color:'#191918'},
  shade:{flex:1,justifyContent:'flex-end',backgroundColor:'#12121266'},
  sheet:{backgroundColor:'#fcfaf5',borderTopLeftRadius:30,borderTopRightRadius:30,maxHeight:'86%',padding:24,paddingBottom:44,gap:14},
  save:{alignItems:'center',justifyContent:'center',minHeight:54,borderRadius:30,padding:12},
});
