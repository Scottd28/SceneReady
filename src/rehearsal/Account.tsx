import { saveProfile } from './profile';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Tabs, type Tab } from './Tabs';
import { updatePreferences, usePreferences, type Preferences } from './preferences';
import { scales } from './settings';
import { samples } from './Cast';

const moss='#285840';
const titles={
  profile:'Edit profile', defaults:'Rehearsal defaults', voice:'Offline voices',
  access:'Accessibility', privacy:'Privacy & storage',
};
type Sheet=keyof typeof titles;

function Avatar({name,uri}:{name:string;uri:string}){
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase();
  return <View style={s.avatar} accessible={false}>
    {uri?<Image source={{uri}} style={StyleSheet.absoluteFill} accessible={false}/>:
      <Text style={s.initials} maxFontSizeMultiplier={1.3}>{initials}</Text>}
  </View>;
}

function removeFile(file?:File){
  try { if(file?.exists) file.delete(); } catch { /* A missing cache file needs no cleanup. */ }
}

export default function Account({navigate}:{navigate:(tab:Tab)=>void}){
  const prefs=usePreferences();
  const [sheet,open]=useState<Sheet>();
  const [name,rename]=useState('');
  const [picked,pick]=useState<string>();
  const [busy,setBusy]=useState(false);
  const [error,warn]=useState('');
  const saved=prefs.photo?new File(Paths.document,prefs.photo):undefined;
  const uri=saved?.exists?saved.uri:'';
  const photo=picked??uri;

  function discardTemp(){
    if(picked?.startsWith(Paths.cache.uri)) removeFile(new File(picked));
    pick(undefined);
  }
  function dismiss(){
    discardTemp();
    warn('');
    open(undefined);
  }
  function edit(){
    rename(prefs.name);
    open('profile');
  }
  async function choose(){
    setBusy(true);
    warn('');
    try{
      const result=await launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.8});
      if(!result.canceled && result.assets[0]){
        discardTemp();
        pick(result.assets[0].uri);
      }
    }catch{
      warn('Couldn’t open that photo. Please try another image.');
    }finally{setBusy(false);}
  }
  async function save(){
    if(!name.trim() || busy) return;
    setBusy(true);
    try{
      await saveProfile(name,prefs.photo,picked,async uri=>{
        const source=new File(uri);
        const next=new File(Paths.document,'profile-'+Date.now()+(source.extension||'.jpg'));
        try {
          await source.copy(next);
          return next.name;
        } catch(error) {
          removeFile(next);
          throw error;
        }
      },updatePreferences,filename=>removeFile(new File(Paths.document,filename)));
      dismiss();
    }catch{
      warn('Couldn’t save your profile. Check available storage and try again.');
    }finally{setBusy(false);}
  }
  function change(patch:Partial<Preferences>){
    try{updatePreferences(patch);warn('');}
    catch{warn('Couldn’t save that setting. Please try again.');}
  }
  function row(key:Sheet,value=''){
    return <Pressable accessibilityRole="button" onPress={()=>open(key)}
      style={({pressed})=>[s.row,pressed && s.pressed]}>
      <Text style={[s.label,s.flex]}>{titles[key]}</Text>
      {!!value && <Text style={s.meta}>{value}</Text>}
      <Text style={s.chevron}>›</Text>
    </Pressable>;
  }
  function toggle(key:'lines'|'directions'|'solid'|'motion',label:string){
    return <View style={s.row}>
      <Text style={[s.label,s.flex]}>{label}</Text>
      <Switch accessibilityLabel={label} value={prefs[key]} trackColor={{true:moss}} onValueChange={value=>change({[key]:value})}/>
    </View>;
  }
  function timing(key:'speed'|'delay',label:string){
    const options=scales[key];
    const value=prefs[key];
    return <View style={s.row}>
      <Text style={[s.label,s.flex]}>{label}</Text>
      <Text accessibilityLiveRegion="polite" style={s.meta}>{value}{key==='speed'?'×':' s'}</Text>
      <View style={s.stepper}>{[-1,1].map(delta=>{
        const next=options[options.indexOf(value)+delta];
        return <Pressable key={delta} accessibilityRole="button" disabled={next===undefined}
          accessibilityLabel={(delta<0?'Decrease ':'Increase ')+label.toLowerCase()}
          onPress={()=>change({[key]:next})} style={[s.tap,next===undefined && s.disabled]}>
          <Text style={s.sign}>{delta<0?'−':'+'}</Text>
        </Pressable>;
      })}</View>
    </View>;
  }
  function info(label:string,value:string){
    return <View style={s.row}><Text style={[s.label,s.flex]}>{label}</Text><Text style={[s.meta,s.value]}>{value}</Text></View>;
  }
  return <SafeAreaView style={s.screen}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!!uri&&<Image accessible={false} source={{uri}} blurRadius={64} style={{width:'100%',height:'67%',transform:[{scale:1.15}]}}/>}
      <View style={[StyleSheet.absoluteFill,{backgroundImage:'linear-gradient(180deg, #ffffff99 0%, #fcfaf5cc 32%, #fcfaf5 66%)'}]}/>
    </View>
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.bar}>
        <View style={s.side}/>
        <Text accessibilityRole="header" style={s.heading}>Account</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={edit} style={s.side}>
          <Text style={s.link}>Edit</Text>
        </Pressable>
      </View>
      <View style={s.identity}>
        <Pressable accessibilityRole="button" accessibilityLabel={uri?'Change profile photo':'Add profile photo'} onPress={edit}>
          <Avatar name={prefs.name} uri={uri}/>
          <View style={s.badge}><Text allowFontScaling={false} style={s.plus}>{uri?'✎':'+'}</Text></View>
        </Pressable>
        <Text style={s.name}>{prefs.name}</Text>
        <Text style={s.meta}>On this device</Text>
      </View>
      <Text accessibilityRole="header" style={s.section}>Rehearsal</Text>
      <View style={s.group}>
        {row('defaults',prefs.speed+'× · '+prefs.delay+' s')}
        {row('voice',samples.length?'Previews':'Text cues')}
      </View>
      <Text accessibilityRole="header" style={s.section}>App settings</Text>
      <View style={s.group}>{row('access')}{row('privacy')}</View>
    </ScrollView>
    <Tabs tab="Account" navigate={navigate}/>
    <Modal visible={!!sheet} transparent animationType={prefs.motion?'none':'slide'} onRequestClose={()=>{if(!busy)dismiss();}}>
      <KeyboardAvoidingView style={s.shade} behavior={Platform.OS==='ios'?'padding':undefined}>
        <View style={s.sheet}>
          <View style={s.bar}>
            <Text accessibilityRole="header" style={s.title}>{sheet && titles[sheet]}</Text>
            <Pressable accessibilityRole="button" style={s.tap} onPress={dismiss} disabled={busy}>
              <Text style={s.link}>{sheet==='profile'?'Cancel':'Done'}</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:20}}>
            {sheet==='profile' && <>
              <Avatar name={name} uri={photo}/>
              <Pressable accessibilityRole="button" disabled={busy} onPress={choose} style={s.tap}>
                <Text style={s.link}>{photo?'Change photo':'Choose photo'}</Text>
              </Pressable>
              {!!photo && <Pressable accessibilityRole="button" disabled={busy} style={s.tap} onPress={()=>{discardTemp();pick('');}}>
                <Text style={s.remove}>Remove photo</Text>
              </Pressable>}
              <Text style={s.label}>Display name</Text>
              <TextInput accessibilityLabel="Display name" style={s.input} value={name} editable={!busy}
                maxLength={50} onChangeText={rename} autoComplete="off" autoCorrect={false}/>
              <Pressable accessibilityRole="button" onPress={save} disabled={busy||!name.trim()}
                style={[s.save,(busy||!name.trim()) && s.disabled]}>
                <Text style={s.saveText}>Save profile</Text>
              </Pressable>
            </>}
            {sheet==='defaults' && <>
              <Text style={s.meta}>Used when you first set up a production.</Text>
              <View style={s.group}>
                {timing('speed','Voice speed')}{timing('delay','Cue delay')}
                {toggle('lines','Show my lines')}{toggle('directions','Read stage directions')}
              </View>
              <Text style={s.meta}>Stage directions are available in Full Scene.</Text>
            </>}
            {sheet==='voice' && <>
              <Text style={s.meta}>Choose the system voice or download Reverb in Rehearsal Setup.</Text>
              <View style={s.group}>
                {info('Local voice previews',String(samples.length))}
                {info('Reverb','Not installed')}
                {info('Offline system voice','Unavailable')}
              </View>
            </>}
            {sheet==='access' && <View style={s.group}>
              {toggle('motion','Reduce motion')}{toggle('solid','Reduce transparency')}
            </View>}
            {sheet==='privacy' && <>
              <Text style={s.meta}>Your profile, scripts and rehearsal history stay on this device. No sign-in is required. Android OCR may send non-content performance and usage metrics to Google; PDF pages and recognized text stay on this device.</Text>
              <View style={s.group}>
                {info('Profile photo',uri?'Stored locally':'None')}
                {info('Scripts and history','Stored locally')}
                {info('Rehearsal recordings','None')}
                {info('Microphone','Optional per turn')}
              </View>
            </>}
            {!!error && <Text accessibilityRole="alert" style={s.remove}>{error}</Text>}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#c3d1ed'},
  page:{paddingHorizontal:20,paddingTop:10,paddingBottom:36},
  bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:48},
  side:{width:66,minHeight:44,alignItems:'flex-end',justifyContent:'center'},
  heading:{fontSize:17,fontWeight:'600',letterSpacing:-.3,color:'#191a1c',flexShrink:1},
  link:{fontSize:16,fontWeight:'600',color:moss},identity:{alignItems:'center',paddingTop:18,paddingBottom:10},
  avatar:{alignSelf:'center',alignItems:'center',justifyContent:'center',overflow:'hidden',width:92,height:92,borderRadius:46,
    backgroundColor:moss,backgroundImage:'linear-gradient(155deg, #617f6a, #305443)'},
  initials:{color:'white',fontSize:32,fontWeight:'500',letterSpacing:-1},
  badge:{position:'absolute',right:0,bottom:0,backgroundColor:'white',width:30,height:30,borderRadius:15,
    alignItems:'center',justifyContent:'center',boxShadow:'0 2px 6px #18372a22'},
  plus:{fontSize:21,color:moss,fontWeight:'600'},
  name:{fontSize:25,fontWeight:'700',letterSpacing:-.8,color:'#191a1c',textAlign:'center',marginTop:13,marginBottom:5},
  meta:{fontSize:15,color:'#525c57',lineHeight:21},section:{fontSize:14,color:'#515e57',fontWeight:'600',marginLeft:14,marginTop:24,marginBottom:8},
  group:{backgroundColor:'white',borderRadius:17,overflow:'hidden',paddingLeft:15},
  row:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:9,paddingRight:14,minHeight:56,
    borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#dce2dd'},
  label:{fontSize:17,color:'#191a1c',letterSpacing:-.25},chevron:{fontSize:24,color:'#69766f'},
  pressed:{backgroundColor:'#edf3ee'},shade:{flex:1,justifyContent:'flex-end',backgroundColor:'#091c1359'},
  sheet:{backgroundColor:'#f5f6ef',maxHeight:'90%',borderTopLeftRadius:28,borderTopRightRadius:28,padding:22,gap:12},
  title:{fontSize:23,fontWeight:'700',letterSpacing:-.6,color:'#191a1c',flexShrink:1},
  tap:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},
  remove:{color:'#963939',fontSize:16},input:{backgroundColor:'white',borderRadius:12,padding:14,fontSize:17,color:'#191a1c',borderWidth:1,borderColor:'#abb8ae'},
  save:{minHeight:52,borderRadius:28,backgroundColor:moss,justifyContent:'center',alignItems:'center'},
  saveText:{fontSize:17,fontWeight:'600',color:'white'},value:{maxWidth:'50%',textAlign:'right'},
  stepper:{flexDirection:'row',backgroundColor:'#edf3ee',borderRadius:24},sign:{fontSize:23,color:moss},disabled:{opacity:.4},
});
