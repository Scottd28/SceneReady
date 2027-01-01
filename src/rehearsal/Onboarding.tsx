import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Art, palettes } from './Artwork';
import { usePreferences, updatePreferences } from './preferences';
import { useSpeech } from './speech';
import { PageTransition } from './Transitions';

const cue='I thought you’d gone. What made you come back?';
const blue='#153994';
const choices=[
  ['description','Bring your script','Choose a PDF or paste the dialogue. Review the lines before rehearsal.'],
  ['people-outline','Choose your roles','Select every part you play. System voices read the other parts.'],
  ['lock-outline','Practice privately','Your script stays on this device. You can rehearse without a microphone.'],
] as const;

export default function Onboarding({finish}:{finish:(importing:boolean)=>void}){
  const [page,go]=useState(0);
  const [access,settings]=useState(false);
  const [shown,reveal]=useState(false);
  const [played,mark]=useState(false);
  const prefs=usePreferences();
  const audio=useSpeech();
  const {width,height}=useWindowDimensions();
  const w=Math.min(width*.41,height*.21,177);
  function change(next:number){
    audio.cancel();settings(false);go(next);
  }
  function control(name:string,action:()=>void,icon?:React.ComponentProps<typeof MaterialIcons>['name']){
    return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={action} style={icon?s.disc:s.link}>
      {icon?<MaterialIcons name={icon} size={26} color="#191918"/>:<Text style={s.linkText}>{name}</Text>}
    </Pressable>;
  }
  function toggle(key:'motion'|'solid'|'lines',label:string){
    return <View style={s.row}><Text style={[s.bold,{flex:1}]}>{label}</Text>
      <Switch accessibilityLabel={label} value={prefs[key]} trackColor={{true:blue}}
        onValueChange={value=>{updatePreferences({[key]:value});reveal(false);}}/></View>;
  }
  const accessibility=control('Accessibility settings',()=>settings(true),'accessibility-new');
  return <SafeAreaView style={{flex:1,backgroundColor:'#fcfaf5',backgroundImage:
    'linear-gradient(180deg, '+['#c4d5fa','#e2eafa','#d2e4da'][page]+', #fcfaf5 62%)'}}>
    <View style={s.row}>
      {access?control('Back',()=>settings(false),'chevron-left'):page?control('Back',()=>change(page-1),'chevron-left'):accessibility}
      {!access&&(page===2?accessibility:control('Skip',()=>finish(false)))}
    </View>
    <PageTransition route={access?'access':String(page)} reducedMotion={prefs.motion}>
      <ScrollView contentContainerStyle={s.center}>
        {access?<><Text accessibilityRole="header" style={s.title}>Accessibility</Text>
          {toggle('motion','Reduce motion')}{toggle('solid','Reduce transparency')}{toggle('lines','Show my lines by default')}
        </>:page===0?<><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{height:w*1.6,alignItems:'center',justifyContent:'center',marginBottom:18}}>
          {(['The Seagull','A Midsummer Night’s Dream','Twelfth Night'] as const).map((title,i)=>{
            const size=i===2?w:w*.88;
            return <View key={title} style={{position:'absolute',boxShadow:'0 12px 18px #12183645',transform:[{translateX:[-w*.44,w*.44,0][i]!},{rotate:['-16deg','16deg','0deg'][i]!}]}}>
              <Art cover={{title,colors:palettes[[6,5,4][i]!]!,design:[2,4,1][i]}} style={{width:size,height:size*1.4,borderRadius:4}}/>
            </View>;
          })}
        </View>
        <Text accessibilityRole="header" style={s.title}>Welcome to{'\n'}<Text style={{color:blue}}>SceneReady</Text></Text>
        <Text style={s.body}>Hear your cues, practice your lines, and pick up where you left off.</Text></>:page===1?<View style={{gap:15}}>
          <Text accessibilityRole="header" style={[s.title,s.left]}>Try a cue</Text>
          <Text style={[s.body,s.left]}>Play the cue, then say your line as Eli. Your microphone is off.</Text>
          <View style={s.row}><Text style={s.bold}>Mara</Text>
            {control(audio.playing?'Stop cue':played?'Replay cue':'Play cue',()=>{if(audio.playing)audio.cancel();else{mark(true);audio.speak(cue);}})}
          </View>
          <Text style={s.dialogue}>{cue}</Text>
          <View style={{alignItems:'flex-end',gap:8,marginVertical:12}}>
            <Text style={s.bold}>Eli · You</Text>
            {shown||prefs.lines?<Text accessibilityLiveRegion="polite" style={[s.dialogue,{textAlign:'right'}]}>I left my keys on the kitchen table.</Text>:<>
              <Pressable accessibilityRole="button" accessibilityLabel="Reveal your line" style={s.dots} onPress={()=>reveal(true)}>
                <MaterialIcons name="more-horiz" size={40} color={blue}/>
              </Pressable><Text>Tap the dots for your line.</Text></>}
          </View>
          {toggle('lines','Show my lines by default')}
          <Text accessibilityLiveRegion="polite" style={[s.body,{fontSize:15}]}>{audio.status||'If you can’t hear the cue, check silent mode and volume.'}</Text>
        </View>:<>
          <Text accessibilityRole="header" style={s.title}>Your first rehearsal</Text>
          {choices.map(([icon,title,body])=><View key={title} style={[s.row,{marginTop:14}]}>
            <MaterialIcons name={icon} size={28} color={blue}/>
            <View style={{flex:1,gap:4}}><Text style={s.bold}>{title}</Text><Text style={[s.body,s.left]}>{body}</Text></View>
          </View>)}
        </>}
      </ScrollView>
    </PageTransition>
    <View style={{paddingHorizontal:22,paddingBottom:12}}>
      {!access&&<View accessible accessibilityLabel={'Step '+(page+1)+' of 3'} style={s.progress}>
        {[0,1,2].map(i=><View key={i} style={{height:7,width:7,borderRadius:4,backgroundColor:i===page?blue:'#c6c8cd'}}/>)}
      </View>}
      <Pressable accessibilityRole="button" style={s.primary} onPress={()=>access?settings(false):page===2?finish(true):change(page+1)}>
        <Text style={[s.bold,{color:'white'}]}>{access?'Done':['Try a Cue','Continue','Import a Script'][page]}</Text>
      </Pressable>
      {!access&&page!==1&&control(page?'Explore Sample Library':'Import a Script',()=>finish(!page))}
    </View>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16,minHeight:54,marginHorizontal:20},
  center:{flexGrow:1,justifyContent:'center',padding:22,gap:14},
  title:{color:'#191918',fontSize:36,letterSpacing:-1.2,textAlign:'center',fontWeight:'700'},
  body:{fontSize:18,color:'#50535b',textAlign:'center'},
  left:{textAlign:'left'},
  bold:{fontSize:18,color:'#191918',fontWeight:'600'},
  dialogue:{fontSize:27,fontWeight:'700',letterSpacing:-.7,color:'#191918'},
  disc:{height:48,width:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#ffffffcc'},
  link:{minHeight:48,justifyContent:'center',alignItems:'center'},
  linkText:{fontSize:17,fontWeight:'600',color:blue},
  primary:{minHeight:54,alignItems:'center',justifyContent:'center',backgroundColor:blue,borderRadius:32},
  dots:{backgroundColor:'#dce6fc',paddingHorizontal:22,minHeight:48,borderRadius:25,justifyContent:'center'},
  progress:{flexDirection:'row',justifyContent:'center',gap:8,paddingVertical:18},
});
