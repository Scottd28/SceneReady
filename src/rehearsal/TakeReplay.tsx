import { useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { MaterialIcons } from '@expo/vector-icons';

const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');

export default function TakeReplay({audio}:{audio:Uint8Array}){
  const player=useAudioPlayer(null,{updateInterval:200});
  const status=useAudioPlayerStatus(player);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    const file=new File(Paths.cache,'review-'+Date.now()+'-'+Math.random()+'.wav');
    let closed=false;
    const remove=()=>{if(file.exists)file.delete();};
    void file.write(audio).then(()=>{
      if(closed)remove();
      else player.replace(file.uri);
    }).catch(()=>{if(!closed)fail(true);});
    const sub=AppState.addEventListener('change',state=>{if(state!=='active')player.pause();});
    return ()=>{closed=true;sub.remove();remove();};
  },[audio,player]);
  if(failed||status.playbackState==='error')return <Text style={{color:'#ffffff'}}>Take unavailable</Text>;
  const seek=(offset:number)=>player.seekTo(Math.max(0,Math.min(status.duration,status.currentTime+offset)));
  return <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <Pressable accessibilityRole="button" accessibilityLabel={status.playing?'Pause my recording':'Play my recording'}
      disabled={!status.isLoaded} onPress={async()=>{
        if(status.playing)return player.pause();
        if(status.currentTime>=status.duration-0.05)await player.seekTo(0);
        player.play();
      }} style={{width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:'#ffffff24'}}>
      <MaterialIcons name={status.playing?'pause':'play-arrow'} size={30} color="white"/>
    </Pressable>
    <View style={{flex:1}}>
      <Text style={{color:'#ffffff',fontWeight:'600'}}>Your recording</Text>
      <Text style={{color:'#ffffffce'}}>{clock(status.currentTime)} / {clock(status.duration)}</Text>
    </View>
    {[-10,10].map(offset=><Pressable key={offset} accessibilityRole="button" disabled={!status.isLoaded}
      accessibilityLabel={offset<0?'Back ten seconds':'Forward ten seconds'} onPress={()=>void seek(offset)}
      style={{padding:10}}><MaterialIcons name={offset<0?'replay-10':'forward-10'} size={25} color="#ffffff"/></Pressable>)}
  </View>;
}
