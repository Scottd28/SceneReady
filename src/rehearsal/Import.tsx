import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard, useWindowDimensions, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { requireNativeModule, type NativeModule } from 'expo';
import * as Picker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { openDatabaseSync } from 'expo-sqlite';
import {
  Art, CoverMotif, coverDesigns, importPaletteNames, importPaletteOffset, palettes, type Cover,
} from './Artwork';
import { parseScript, type Show } from './importScript';
import type { Line, Scene } from './plan';
import { demos } from './edition';
import { usePreferences } from './preferences';
import { PageTransition } from './Transitions';
import { MaterialIcons } from '@expo/vector-icons';

const db=openDatabaseSync('library.sqlite');
db.execSync('CREATE TABLE IF NOT EXISTS productions (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
let importSequence=0;
type Stage='name'|'cover'|'source'|'paste'|'reading'|'imported'|'review'|'manage'|'line'|'role'|'ready';
type LineRef={sceneId:string;lineId:string};
type ReadProgress={requestId:string;page:number;totalPages:number};
type ScriptReaderModule=NativeModule<{onReadProgress:(progress:ReadProgress)=>void}> & {
  readPages?:(uri:string,requestId:string,first:number,last:number,spread:boolean)=>Promise<string[]>;
  addListener:(eventName:'onReadProgress',listener:(progress:ReadProgress)=>void)=>{remove:()=>void};
};
const sampleScript=`SCENE 1
[The tide is out. A bell sounds across the bay.]
MARA: You moved the boat.
ELI: Six feet. Maybe seven.
MARA: I tied it to the red post.
JUNE: That’s the thing about the red post.
[June holds up a length of rope.]
JUNE: It came with us.
SCENE 2
[On the jetty, just before dawn.]
ELI: Can you see the shore?
MARA: I can see our kitchen light.
MARA: Somebody’s up.`;

export function library(){
  const saved=db.getAllSync<{data:string}>('SELECT data FROM productions ORDER BY rowid DESC')
     .map(row=>{
      const {actor,...show}=JSON.parse(row.data) as Show & {actor?:string};
      return {...show,roles:show.roles ?? (actor?[actor]:[]),voices:show.voices ?? {}};
    });
  const ids=new Set(demos.map(show=>show.id));
  return [...saved.filter(show=>!ids.has(show.id)),...demos.map(demo=>{
    const cast=saved.find(show=>show.id===demo.id);
    return cast ? {...demo,settings:cast.settings,roles:cast.roles,voices:cast.voices} : demo;
  })];
}

export function saveCast(show:Show){
  db.runSync('INSERT OR REPLACE INTO productions VALUES (?,?)',show.id,JSON.stringify(show));
}

export function coverFor(show:Show):Cover{
  if(show.id==='last-bus-demo') return require('../../assets/player/bus.png') as number;
  if(show.id==='ring-demo') return require('../../assets/player/night.png') as number;
  const colors=palettes[show.palette]??palettes[0];
  const photo=show.coverImage?new File(Paths.document,show.coverImage):undefined;
  const hasPhoto=!!photo?.exists;
  return {
    title:show.title,colors,design:show.coverDesign,
    imageUri:hasPhoto?photo?.uri:undefined,
    textColor:hasPhoto?'#fff0cf':show.palette===importPaletteOffset+5?'#60223e':undefined,
    motifColor:hasPhoto?'#fff0cf':show.palette===importPaletteOffset+5?'#60223e':undefined,
    titleVisible:hasPhoto?show.coverShowTitle??true:true,
  };
}

function removeCover(name?:string){
  if(!name)return;
  const file=new File(Paths.document,name);
  if(file.exists)file.delete();
}

export default function Import({visible,close,onComplete}:{
  visible:boolean;close:()=>void;onComplete:(show:Show)=>void;
}){
  const {motion}=usePreferences();
  const [id,setId]=useState(()=>Date.now().toString(36));
  const [stage,setStage]=useState<Stage>('name');
  const [trail,setTrail]=useState<Stage[]>([]);
  const [direction,setDirection]=useState<'forward'|'back'>('forward');
  const [title,name]=useState('');
  const [author,credit]=useState('');
  const [palette,pickPalette]=useState(importPaletteOffset);
  const [design,pickDesign]=useState(0);
  const [coverImage,setCoverImage]=useState<string|undefined>(undefined);
  const [coverShowTitle,setCoverShowTitle]=useState(true);
  const [reviewPage,setReviewPage]=useState(0);
  const [first,fromPage]=useState('');
  const [last,toPage]=useState('');
  const [spread,setSpread]=useState(false);
  const [clean,setClean]=useState(true);
  const [analysis,setAnalysis]=useState('');
  const [solo,setSolo]=useState(false);
  const [raw,edit]=useState('');
  const [scenes,setScenes]=useState<Scene[]>([]);
  const [actorRole,chooseRole]=useState('');
  const [lineRef,setLineRef]=useState<LineRef|undefined>(undefined);
  const [error,warn]=useState('');
  const [busy,setBusy]=useState(false);
  const [readProgress,setReadProgress]=useState<ReadProgress>();
  const job=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const committed=useRef(false);
  const coverRef=useRef<string|undefined>(undefined);
  coverRef.current=coverImage;
  const roleNames=useMemo(()=>[...new Set(scenes.flatMap(scene=>
    scene.lines.flatMap(line=>line.speaker?[line.speaker]:[])))],[scenes]);
  const selectedPalette=palette;
  const colors=palettes[selectedPalette]??palettes[0];
  const window=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const cover={
    title:title.trim()||'Your show',colors,design,
    imageUri:coverImage?new File(Paths.document,coverImage).uri:undefined,
    textColor:coverImage?'#fff0cf':palette===importPaletteOffset+5?'#60223e':undefined,
    motifColor:coverImage?'#fff0cf':palette===importPaletteOffset+5?'#60223e':undefined,
    titleVisible:coverShowTitle,
  };
  const currentLine=lineRef
    ? scenes.find(scene=>scene.id===lineRef.sceneId)?.lines.find(line=>line.id===lineRef.lineId)
    : undefined;
  const currentScene=lineRef?scenes.find(scene=>scene.id===lineRef.sceneId):undefined;

  useEffect(()=>{
    if(!visible)setStage('name');
    if(visible){
      committed.current=false;
      job.current++;
      setId(Date.now().toString(36)+'-'+(++importSequence).toString(36));
      setStage('name');setTrail([]);setDirection('forward');
      name('');credit('');pickPalette(importPaletteOffset);pickDesign(0);
      setCoverImage(undefined);setCoverShowTitle(true);coverRef.current=undefined;setReadProgress(undefined);
      fromPage('');toPage('');setSpread(false);setSolo(false);setClean(true);setAnalysis('');
      edit('');setScenes([]);chooseRole('');setLineRef(undefined);warn('');setBusy(false);
    }else if(!committed.current){
      job.current++;
      if(timer.current)clearTimeout(timer.current);
      removeCover(coverRef.current);
      coverRef.current=undefined;
      setCoverImage(undefined);
    }
  },[visible]);

  function go(next:Stage){
    setDirection('forward');
    setTrail(previous=>[...previous,stage]);
    setStage(next);
    warn('');
  }
  function back(){
    if(busy)return;
    const previous=trail.at(-1);
    if(!previous){dismiss();return;}
    setDirection('back');
    setTrail(items=>items.slice(0,-1));
    setStage(previous);
    warn('');
  }
  function replaceStage(next:Stage){
    setDirection('forward');
    setStage(next);
    warn('');
  }
  function dismiss(){
    job.current++;
    if(timer.current)clearTimeout(timer.current);
    close();
  }
  function parseText(text:string,asSolo=solo,detect=false){
    edit(text);
    let result=parseScript(text,id,asSolo,clean);
    const counts=new Map<string,number>();
    for(const scene of result.scenes)for(const line of scene.lines){
      if(line.speaker)counts.set(line.speaker,(counts.get(line.speaker)??0)+1);
    }
    const likelySolo=detect&&!asSolo&&result.labels.length>=3&&!/^[A-Z][A-Z '-]{0,30}[:.]\s+\S/m.test(text)&&
      ![...counts.values()].some(count=>count>=3);
    if(likelySolo){
      setSolo(true);
      result=parseScript(text,id,true,clean);
    }
    setAnalysis([
      likelySolo?'No recurring speakers found. Using Solo text.':'',
      result.removed?result.removed+' publishing or title lines excluded.':'',
      result.labels.length?result.labels.length+' numbered section markers found.':'',
      result.labels[0]&&result.labels[0]>1?'First marker is '+result.labels[0]+'. Check the opening.':'',
      result.gaps.length?'Check for missed breaks before sections '+result.gaps.join(', ')+'.':'',
    ].filter(Boolean).join(' '));
    if(!result.roles.length){
      warn('No character dialogue was found. Add a speaker and line, such as MARA: Hello.');
      return false;
    }
    setReviewPage(0);
    setScenes(result.scenes);
    chooseRole(result.roles[0]??'');
    warn('');
    return true;
  }
  function startSample(){
    const token=++job.current;
    setBusy(true);
    setReadProgress(undefined);
    setDirection('forward');
    setStage('reading');
    if(!trail.includes('source'))setTrail(previous=>[...previous,stage]);
    if(!title.trim())name('Low Tide');
    if(!author.trim())credit('Nora Vale');
    timer.current=setTimeout(()=>{
      if(token!==job.current)return;
      if(parseText(sampleScript,false))replaceStage('imported');
      else replaceStage('paste');
      setBusy(false);
    },motion?0:420);
  }
  async function readPdf(){
    const start=Number(first||1),end=Number(last);
    if(!/^\d{0,6}$/.test(first)||!/^\d{0,6}$/.test(last)||start<1||(last&&end<start)){
      warn('Enter a valid PDF page range starting at 1 or later.');
      return;
    }
    const token=++job.current;
    const requestId=token.toString();
    let removeProgress:(()=>void)|undefined;
    setBusy(true);warn('');
    setReadProgress(undefined);
    setDirection('forward');
    setTrail(previous=>[...previous,stage]);
    setStage('reading');
    try{
      const file=await Picker.getDocumentAsync({type:'application/pdf',copyToCacheDirectory:true});
      if(token!==job.current)return;
      if(file.canceled){
        setTrail(previous=>previous.slice(0,-1));
        replaceStage('source');
        return;
      }
      const asset=file.assets[0];
      if(!asset)throw new Error('The selected PDF was not available.');
      const reader=requireNativeModule<ScriptReaderModule>('ScriptReader');
      if(!reader.readPages){
        replaceStage('source');
        warn('Rebuild the development app to use the updated PDF reader.');
        return;
      }
      const subscription=reader.addListener('onReadProgress',progress=>{
        if(progress.requestId===requestId&&token===job.current)setReadProgress(progress);
      });
      removeProgress=()=>subscription.remove();
      const pages=await reader.readPages(asset.uri,requestId,start,end,spread);
      if(token!==job.current)return;
      const text=pages.map((page,index)=>'[Page '+(index+start)+']\n'+page).join('\n');
      if(!pages.length){
        replaceStage('source');
        warn('That range is outside this PDF.');
        return;
      }
      if(!pages.some(page=>page.trim())){
        replaceStage('paste');
        warn('No readable text was recognized. Try a clearer scan, a text-based PDF, or paste the script instead.');
        return;
      }
      if(!title.trim())name(asset.name.replace(/\.pdf$/i,''));
      if(parseText(text,solo,true))replaceStage('imported');
      else{
        replaceStage('paste');
        warn('No speakers found. Try Solo text or edit the extracted lines below.');
      }
    }catch{
      if(token===job.current){
        replaceStage('paste');
        warn('Couldn’t read this PDF. Try another file or paste the script text instead.');
      }
    }finally{
      removeProgress?.();
      if(token===job.current){
        setBusy(false);
        setReadProgress(undefined);
      }
    }
  }
  async function choosePhoto(){
    setBusy(true);warn('');
    let destination:File|undefined;
    try{
      const token=job.current;
      const result=await launchImageLibraryAsync({
        mediaTypes:['images'],allowsEditing:true,aspect:[5,7],quality:0.85,
      });
      if(token!==job.current||result.canceled||!result.assets[0])return;
      const source=new File(result.assets[0].uri);
      destination=new File(Paths.document,'cover-'+id+'-'+Date.now()+(source.extension||'.jpg'));
      await source.copy(destination);
      if(token!==job.current){destination.delete();return;}
      const previous=coverImage;
      setCoverImage(destination.name);
      coverRef.current=destination.name;
      if(previous)removeCover(previous);
    }catch{
      if(destination?.exists)destination.delete();
      warn('Couldn’t save that cover image on this device. Check available storage and try again.');
    }finally{setBusy(false);}
  }
  function updateLine(sceneId:string,lineId:string,patch:Partial<Line>){
    setScenes(previous=>previous.map(scene=>scene.id===sceneId?{
      ...scene,lines:scene.lines.map(line=>line.id===lineId?{...line,...patch}:line),
    }:scene));
  }
  function addLine(scene:Scene){
    const line:Line={id:scene.id+'-l'+Date.now().toString(36),speaker:roleNames[0]??null,text:''};
    setScenes(previous=>previous.map(item=>item.id===scene.id?{...item,lines:[...item.lines,line]}:item));
    setLineRef({sceneId:scene.id,lineId:line.id});
    go('line');
  }
  function addScene(){
    const scene:Scene={id:id+'-s'+Date.now().toString(36),title:'New Scene',lines:[]};
    setScenes(previous=>[...previous,scene]);
  }
  function moveScene(index:number,delta:number){
    setScenes(previous=>{
      const next=[...previous];
      const target=index+delta;
      if(target<0||target>=next.length)return previous;
      [next[index],next[target]]=[next[target]!,next[index]!];
      return next;
    });
  }
  function mergeScene(index:number){
    setScenes(previous=>previous.flatMap((scene,position)=>{
      if(position===index-1)return [{...scene,lines:[...scene.lines,...(previous[index]?.lines??[])]}];
      return position===index?[]:[scene];
    }));
  }
  function removeScene(sceneId:string){
    Alert.alert('Remove this scene?', 'Its lines will be removed from this imported script.', [
      {text:'Cancel',style:'cancel'},
      {text:'Remove',style:'destructive',onPress:()=>setScenes(previous=>previous.filter(scene=>scene.id!==sceneId))},
    ]);
  }
  function splitAfterLine(){
    if(!lineRef)return;
    const sceneIndex=scenes.findIndex(scene=>scene.id===lineRef.sceneId);
    const scene=scenes[sceneIndex];
    const lineIndex=scene?.lines.findIndex(line=>line.id===lineRef.lineId)??-1;
    if(!scene||lineIndex<0||lineIndex>=scene.lines.length-1){
      warn('Add another line after this one before splitting the scene.');
      return;
    }
    const next:Scene={
      id:id+'-s'+Date.now().toString(36),title:'Scene '+(sceneIndex+2),
      lines:scene.lines.slice(lineIndex+1),
    };
    setScenes(previous=>previous.flatMap((item,index)=>index!==sceneIndex?[item]:[
      {...item,lines:item.lines.slice(0,lineIndex+1)},next,
    ]));
    returnToReview();
  }
  function returnToReview(){
    setLineRef(undefined);
    setTrail(previous=>previous.slice(0,-1));
    replaceStage('review');
  }
  function save(){
    if(!title.trim())return warn('Enter a show title before adding it to your library.');
    if(!actorRole||!roleNames.includes(actorRole))return warn('Choose the role you are rehearsing.');
    if(scenes.some(scene=>scene.lines.some(line=>!line.text.trim())))
      return warn('Finish or remove every empty line before adding this script.');
    if(scenes.some(scene=>!scene.lines.length))
      return warn('Add a line to every scene or remove the empty scene before adding this script.');
    if(!scenes.some(scene=>scene.lines.some(line=>line.speaker)))
      return warn('Assign a character to at least one line before adding this script.');
    const show:Show={
      id,title:title.trim(),author:author.trim(),palette,coverDesign:design,coverImage,
      coverShowTitle,
      roles:[actorRole],voices:{},scenes,
    };
    try{
      saveCast(show);
      committed.current=true;
      onComplete(show);
    }catch{
      warn('Couldn’t save this script on your device. Check available storage and try again.');
    }
  }
  function action(label:string,onPress:()=>void,variant:'primary'|'secondary'='primary',disabled=false){
    return <ActionButton key={label} label={label} onPress={onPress} accent={accent}
      variant={variant} disabled={disabled}/>;
  }
  function footer(){
    switch(stage){
      case 'paste':return action('Read script',()=>{
        if(parseText(raw))replaceStage('imported');
      },'primary',busy);
      case 'reading':return null;
      case 'imported':return <>
        {action('Review lines',()=>go('review'),'secondary')}
        {action('Choose your role',()=>go('role'), 'primary',roleNames.length===0)}
      </>;
      case 'review':return <>
        {action('Manage scenes',()=>go('manage'),'secondary')}
        {action('Choose your role',()=>go('role'),'primary',roleNames.length===0)}
      </>;
      case 'manage':return action('Done',()=>go('review'));
      case 'line':return action('Save line',()=>{
        if(!currentLine?.text.trim())return warn('Enter dialogue or remove this line.');
        returnToReview();
      },'primary',!currentLine);
      case 'role':return action('Continue',()=>go('ready'),'primary',!actorRole||!roleNames.includes(actorRole));
      case 'ready':return action('Add to Library',save,'primary',!actorRole||!roleNames.includes(actorRole));
      default:return null;
    }
  }
  function option(label:string,value:boolean,set:(v:boolean)=>void){
    return <Pressable style={s.link} accessibilityRole="checkbox" accessibilityState={{checked:value}} onPress={()=>set(!value)}>
      <MaterialIcons name={value?'check-box':'check-box-outline-blank'} size={22} color={accent}/>
      <Text style={s.linkText}>{label}</Text>
    </Pressable>;
  }
  function stageContent(){
    if(stage==='paste')return <>
      <Text style={s.prompt}>Script text</Text>
      {option('Solo text · no speaker labels',solo,setSolo)}
      {option('Detect sections and exclude credits',clean,setClean)}
      <Text style={s.body}>{solo?'Numbered sections can span pages. Insert Scene 2 on its own line to correct a missed break.':'Label dialogue like MARA: Hello. Put stage directions in brackets.'}</Text>
      {!!scenes.length&&<Text style={s.note}>Reading again replaces any line and scene edits in this draft.</Text>}
      <TextInput multiline accessibilityLabel="Script text" autoCorrect={false} editable={!busy}
        placeholder={'SCENE 1\n[The door opens.]\nMARA: Who’s there?\nELI: Just me.'}
        style={[s.field,s.scriptField]} value={raw} onChangeText={edit}/>
      {errorText()}
    </>;
    if(stage==='reading')return <View style={s.reading}>
      <Art cover={cover} style={s.bookSmall}/>
      <Text style={s.prompt}>Reading script</Text>
      <Text accessibilityLiveRegion="polite" style={s.body}>
        {readProgress?`Reading page ${readProgress.page} of ${readProgress.totalPages}…`:'Selectable text and scanned pages are processed on this device.'}
      </Text>
    </View>;
    if(stage==='imported'){
      const lines=scenes.flatMap(scene=>scene.lines);
      const unassigned=lines.filter(line=>!line.speaker&&!/^[[(]/.test(line.text)).length;
      return <>
        <Text style={s.prompt}>Script imported</Text>
        <Text style={s.body}>Check the scenes and characters we found. You can correct everything before rehearsal.</Text>
        <Art cover={cover} style={s.bookSmall}/>
        <View style={s.summary}>
          <Text style={s.summaryTitle}>{title.trim()}</Text>
          {!!author&&<Text style={s.body}>{author.trim()}</Text>}
          <Text style={s.body}>{scenes.length} {scenes.length===1?'scene':'scenes'} · {roleNames.length} {roleNames.length===1?'character':'characters'}</Text>
          {!!analysis&&<Text style={s.note}>{analysis}</Text>}
          {action('Edit source or change format',()=>replaceStage('paste'),'secondary')}
          {!!unassigned&&<Text style={s.note}>{unassigned} {unassigned===1?'line needs':'lines need'} a speaker. Assign one during review.</Text>}
        </View>
        {errorText()}
      </>;
    }
    if(stage==='review'){
      const pages=scenes.flatMap((scene,index)=>Array.from({length:Math.max(1,Math.ceil(scene.lines.length/40))},
        (_,part)=>({scene,index,part})));
      const position=Math.min(reviewPage,pages.length-1);
      return <>
      <Text style={s.prompt}>Review your script</Text>
      <Text style={s.body}>Edit a line to correct its wording or speaker. Use Manage Scenes to rename, reorder, split or merge scenes.</Text>
      {pages.length>1&&<View style={[s.row,{justifyContent:'space-between'}]}>
        {action('Previous',()=>setReviewPage(position-1),'secondary',position===0)}
        <Text>{position+1} / {pages.length}</Text>
        {action('Next',()=>setReviewPage(position+1),'secondary',position===pages.length-1)}
      </View>}
      {pages.slice(position,position+1).map(({scene,index,part})=><View key={scene.id} style={s.scene}>
        <Text accessibilityRole="header" style={s.sceneTitle}>{scene.title||'Untitled scene'}</Text>
        {scene.lines.slice(part*40,part*40+40).map(line=><Pressable key={line.id} accessibilityRole="button"
          accessibilityLabel={'Edit '+(line.speaker??'stage direction')+': '+line.text}
          onPress={()=>{setLineRef({sceneId:scene.id,lineId:line.id});go('line');}} style={s.lineRow}>
          <View style={s.flex}>
            <Text style={[s.speaker,{color:accent}]}>{line.speaker??'Stage direction'}{line.page?' · PDF p. '+line.page:''}</Text>
            <Text style={s.lineText}>{line.text||'Empty line — tap to add text'}</Text>
          </View>
          <Text style={[s.editLink,{color:accent}]}>Edit</Text>
        </Pressable>)}
        {(part+1)*40>=scene.lines.length&&action('Add a line',()=>addLine(scene),'secondary')}
        {position<pages.length-1&&action('Next section',()=>setReviewPage(position+1),'secondary')}
        {index<scenes.length-1&&<View style={s.divider}/>}
      </View>)}
      {!scenes.length&&<Text style={s.note}>No scenes yet. Add a scene to continue.</Text>}
      {errorText()}
    </>;
    }
    if(stage==='manage')return <>
      <Text style={s.prompt}>Manage scenes</Text>
      <Text style={s.body}>Rename and reorder scenes, merge a scene into the one before it, or add a scene.</Text>
      {scenes.map((scene,index)=><View key={scene.id} style={s.manageScene}>
        <TextInput accessibilityLabel={'Scene '+(index+1)+' title'} value={scene.title}
          onChangeText={value=>setScenes(previous=>previous.map(item=>item.id===scene.id?{...item,title:value}:item))}
          style={s.field}/>
        <View style={s.manageActions}>
          {action('Move up',()=>moveScene(index,-1),'secondary',index===0)}
          {action('Move down',()=>moveScene(index,1),'secondary',index===scenes.length-1)}
          {index>0&&action('Merge with previous',()=>mergeScene(index),'secondary')}
          {scenes.length>1&&action('Remove scene',()=>removeScene(scene.id),'secondary')}
        </View>
        <Text style={s.note}>{scene.lines.length} {scene.lines.length===1?'line':'lines'}</Text>
      </View>)}
      {action('Add scene',addScene,'secondary')}
      {errorText()}
    </>;
    if(stage==='line'&&currentLine&&currentScene)return <>
      <Text style={s.prompt}>Edit line</Text>
      <Text style={s.body}>{currentScene.title}</Text>
      <TextInput accessibilityLabel="Character name" placeholder="Character or role"
        value={currentLine.speaker??''} onChangeText={value=>updateLine(currentScene.id,currentLine.id,{speaker:value.trim()||null})}
        style={s.field}/>
      <View style={s.roleChips}>
        {roleNames.map(role=>action(role,()=>updateLine(currentScene.id,currentLine.id,{speaker:role}),'secondary'))}
        {action('Stage direction',()=>updateLine(currentScene.id,currentLine.id,{speaker:null}),'secondary')}
      </View>
      <TextInput multiline accessibilityLabel="Line text" placeholder="Dialogue or stage direction"
        value={currentLine.text} onChangeText={value=>updateLine(currentScene.id,currentLine.id,{text:value})}
        style={[s.field,s.scriptField]}/>
      {scenes.find(scene=>scene.id===currentScene.id)?.lines.at(-1)?.id!==currentLine.id&&
        action('Split scene after this line',splitAfterLine,'secondary')}
      {action('Delete line',()=>{
        setScenes(previous=>previous.map(scene=>scene.id===currentScene.id
          ?{...scene,lines:scene.lines.filter(line=>line.id!==currentLine.id)}:scene));
        returnToReview();
      },'secondary')}
      {errorText()}
    </>;
    if(stage==='role')return <>
      <Text style={s.prompt}>Who are you playing?</Text>
      <Text style={s.body}>Choose your role. You can change this later in Cast.</Text>
      {roleNames.map(role=><Pressable key={role} accessibilityRole="radio"
        accessibilityState={{checked:actorRole===role}} onPress={()=>chooseRole(role)} style={s.roleRow}>
        <Text style={[s.roleName,s.flex]}>{role}</Text>
        <View style={[s.radio,{borderColor:accent,backgroundColor:actorRole===role?accent:'transparent'}]}>
          {actorRole===role&&<MaterialIcons name="check" size={18} color="white"/>}
        </View>
      </Pressable>)}
      {errorText()}
    </>;
    return <>
      <Text style={s.prompt}>Your script is ready</Text>
      <Text style={s.body}>Add this production to your library. You can edit the script, cast and settings at any time.</Text>
      <Art cover={cover} style={s.book}/>
      <View style={s.summary}>
        <Text style={s.summaryTitle}>{title.trim()}</Text>
        {!!author&&<Text style={s.body}>{author.trim()}</Text>}
        <Text style={s.body}>You play {actorRole} · {scenes.length} {scenes.length===1?'scene':'scenes'}</Text>
      </View>
      {errorText()}
    </>;
  }
  function errorText(){
    return error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null;
  }
  const pageTitle:Record<Stage,string>={
    name:'Name your show',cover:'Choose a cover',source:'Import script',paste:'Paste script',
    reading:'Reading script',imported:'Script imported',review:'Review script',manage:'Manage scenes',
    line:'Edit line',role:'Choose your role',ready:'Ready to rehearse',
  };
  const naming=stage==='name';
  const source=stage==='source';
  const accent=naming?'#812b46':['#153994','#16473e','#a42d1b','#413e32','#523c85','#873855'][palette-importPaletteOffset]!;
  const width=Math.min(390,window.width-18);
  const bookWidth=Math.min(156,width*.41,window.height*.235);
  function clearPhoto(){
    removeCover(coverImage);
    setCoverImage(undefined);
    coverRef.current=undefined;
    setCoverShowTitle(true);
  }
  function advance(){
    if(naming&&!title.trim())return;
    Keyboard.dismiss();
    go(naming?'cover':'source');
  }
  if(naming||stage==='cover'||source)return <Modal visible={visible} transparent animationType={motion?'none':'fade'} onRequestClose={dismiss}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.backdrop}>
      <Pressable accessible={false} onPress={dismiss} style={StyleSheet.absoluteFill}/>
      <View accessibilityViewIsModal style={[s.panel,{width,marginBottom:Math.max(9,insets.bottom/2)}]}>
        <View style={s.heading}>
          {!naming&&<Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={busy} onPress={back} style={[s.navButton,{left:10}]}>
            <View style={s.circle}><MaterialIcons name="chevron-left" color="#62636a" size={25}/></View>
          </Pressable>}
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.headingText}>{naming?'Name Your Show':source?'Import Script':'Choose a Cover'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close import" onPress={dismiss} style={[s.navButton,{right:10}]}>
            <View style={s.circle}><MaterialIcons name="close" size={21} color="#62636a"/></View>
          </Pressable>
        </View>
        <PageTransition compact reducedMotion={motion} direction={direction} route={stage}>
        <ScrollView key={stage} keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={s.compact}>
          <View style={s.binding}>
            <Art cover={naming?{...cover,title:title.trim()||'Your Show',colors:['#792a40','#ffebcd'],design:0,imageUri:undefined,titleVisible:true,textColor:'#fff0cf',motifColor:'#ffebcd'}:cover}
              style={{width:bookWidth,height:bookWidth*1.4,borderRadius:4}}/>
            <View style={s.spine}/>
            <View style={s.pages}/>
          </View>
          {naming?<TextInput accessibilityLabel="Show title" placeholder="Show title" placeholderTextColor="#777" maxLength={75}
            returnKeyType="next" onSubmitEditing={advance} style={s.entry} value={title} onChangeText={value=>{name(value);credit('');}}/>:
          source?<TextInput accessibilityLabel="Playwright" placeholder="Playwright (optional)" placeholderTextColor="#777" style={s.entry} value={author} onChangeText={credit}/>:<>
            <View style={s.row}>
              {importPaletteNames.map((label,i)=>{
                const value=importPaletteOffset+i;
                const checked=!coverImage&&palette===value;
                return <Pressable key={label} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked}} disabled={busy}
                  onPress={()=>{clearPhoto();pickPalette(value);}} style={s.option}>
                  <View style={[s.ring,checked&&{borderColor:accent}]}><View style={[s.color,{backgroundColor:palettes[value]![0]}]}/></View>
                </Pressable>;
              })}
              <Pressable accessibilityRole="button" accessibilityLabel="Choose cover photo" disabled={busy} onPress={choosePhoto} style={s.option}>
                <View style={[s.ring,!!coverImage&&{borderColor:accent}]}><View style={s.color}><MaterialIcons name="image" size={21} color="#35353d"/></View></View>
              </Pressable>
            </View>
            {!coverImage?<View style={[s.row,{marginTop:8}]}>
              {coverDesigns.map((label,i)=><Pressable key={label} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:design===i}}
                style={s.option} onPress={()=>pickDesign(i)}>
                <View style={[s.tile,i===design&&{borderColor:accent}]}>
                  <View style={{flex:1,borderRadius:8,overflow:'hidden',backgroundColor:colors[0]}}>
                    <CoverMotif tile design={i} color={cover.motifColor??colors[1]}/>
                  </View>
                </View>
              </Pressable>)}
            </View>:<Pressable style={s.link} accessibilityRole="checkbox" accessibilityState={{checked:coverShowTitle}} onPress={()=>setCoverShowTitle(!coverShowTitle)}>
              <MaterialIcons name={coverShowTitle?'check-box':'check-box-outline-blank'} size={22} color={accent}/><Text>Show title on image</Text>
            </Pressable>}
            <Text accessibilityLiveRegion="polite" style={s.caption}>{coverImage?'Tap a color to remove the photo':coverDesigns[design]+' · '+importPaletteNames[palette-importPaletteOffset]}</Text>
          </>}
          {source&&<>
            <Text style={s.caption}>PDF pages · leave blank for the whole script</Text>
            <View style={[s.row,{gap:10}]}>
              <TextInput style={[s.field,s.flex]} accessibilityLabel="First PDF page" placeholder="From" keyboardType="number-pad" value={first} onChangeText={fromPage}/>
              <TextInput style={[s.field,s.flex]} accessibilityLabel="Last PDF page" placeholder="To" keyboardType="number-pad" value={last} onChangeText={toPage}/>
            </View>
            {option('Two facing pages per scan',spread,setSpread)}
            {option('Solo text · no speaker labels',solo,setSolo)}
            <Text style={s.caption}>{solo?'Practice short passages grouped by section. ':''}Check scanned text for recognition errors.</Text>
          </>}
          {errorText()}
          {action(source?'Choose PDF':'Continue',source?readPdf:advance,'primary',busy||(naming&&!title.trim()))}
          {naming&&<Pressable accessibilityRole="button" style={s.link} onPress={()=>{name('Low Tide');credit('Nora Vale');go('cover');}}>
            <Text style={[s.linkText,{color:accent}]}>Use Sample Title</Text>
          </Pressable>}
          {source&&<View style={s.row}>
            <Pressable accessibilityRole="button" style={s.option} onPress={()=>go('paste')}><Text style={[s.linkText,{color:accent}]}>Paste Text</Text></Pressable>
            <Pressable accessibilityRole="button" style={s.option} onPress={startSample}><Text style={[s.linkText,{color:accent}]}>Try Sample</Text></Pressable>
          </View>}
        </ScrollView>
        </PageTransition>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
  const footerContent=footer();

  return <Modal visible={visible} transparent animationType={motion?'none':'slide'} onRequestClose={dismiss}>
    <View style={s.shade} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close script import"
        onPress={dismiss} style={StyleSheet.absoluteFill}/>
      <SafeAreaView style={s.sheet} edges={['bottom']}>
        <View style={s.grabber}/>
        <View style={s.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back"
            disabled={!trail.length||busy} onPress={back} style={[s.navButton,{left:10}]}>
            <MaterialIcons name="arrow-back" size={24} color="#191918" style={!trail.length&&s.navDisabled}/>
          </Pressable>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} style={s.navTitle}>{pageTitle[stage]}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close import"
            onPress={dismiss} style={[s.navButton,{right:10}]}><MaterialIcons name="close" size={24} color="#191918" /></Pressable>
        </View>
        <KeyboardAvoidingView style={s.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
          <PageTransition key={stage} route={stage} reducedMotion={motion} direction={direction}>
            <ScrollView key={stage==='review'?reviewPage:stage} keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
              {stageContent()}
            </ScrollView>
          </PageTransition>
        </KeyboardAvoidingView>
        {!!footerContent&&<View style={s.footer}>{footerContent}</View>}
      </SafeAreaView>
    </View>
  </Modal>;
}

function ActionButton({label,onPress,accent,variant,disabled}:{
  label:string;onPress:()=>void;accent:string;variant:'primary'|'secondary';disabled:boolean;
}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed})=>[
      s.action,variant==='primary'?{backgroundColor:accent}:s.secondaryAction,
      disabled&&s.disabled,pressed&&!disabled&&s.pressed,
    ]}>
    <Text style={[s.actionText,variant==='secondary'&&{color:accent}]}>{label}</Text>
  </Pressable>;
}

const s=StyleSheet.create({
  flex:{flex:1,minWidth:0},
  shade:{flex:1,justifyContent:'flex-end',backgroundColor:'#11152266'},
  sheet:{
    height:'91%',maxHeight:900,backgroundColor:'#fcfaf5',
    borderTopLeftRadius:28,borderTopRightRadius:28,overflow:'hidden',
  },
  grabber:{alignSelf:'center',width:38,height:5,borderRadius:4,backgroundColor:'#19191835',marginTop:8,marginBottom:4},
  nav:{
    minHeight:70,paddingHorizontal:60,flexDirection:'row',alignItems:'center',
    justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#19191820',
  },
  navButton:{position:'absolute',top:11,width:48,minHeight:48,alignItems:'center',justifyContent:'center'},
  navText:{fontSize:31,lineHeight:36,color:'#191918'},
  navDisabled:{opacity:0},
  navTitle:{flex:1,textAlign:'center',fontSize:17,fontWeight:'600',color:'#191918'},
  page:{paddingHorizontal:22,paddingTop:22,paddingBottom:22,gap:14},
  prompt:{fontSize:27,lineHeight:34,fontWeight:'700',letterSpacing:-0.7,color:'#191918'},
  body:{fontSize:16,lineHeight:23,color:'#5e5b56'},
  note:{fontSize:14,lineHeight:20,color:'#5e5b56'},
  field:{minHeight:52,paddingHorizontal:14,paddingVertical:12,borderRadius:13,borderWidth:1,
    borderColor:'#cdcac1',backgroundColor:'white',fontSize:17,color:'#191918'},
  scriptField:{minHeight:190,textAlignVertical:'top'},
  book:{width:124,height:174,borderRadius:7,alignSelf:'center',marginVertical:4},
  bookSmall:{width:88,height:123,borderRadius:6,alignSelf:'center',marginVertical:3},
  backdrop:{flex:1,alignItems:'center',justifyContent:'flex-end',backgroundColor:'#16182b42',paddingTop:44},
  panel:{maxHeight:'97%',borderRadius:34,backgroundColor:'#fbfafb',overflow:'hidden'},
  heading:{paddingTop:30,paddingBottom:8,paddingHorizontal:56},
  headingText:{textAlign:'center',color:'#191918',fontSize:25,letterSpacing:-.9,fontWeight:'700'},
  circle:{width:32,height:32,borderRadius:16,backgroundColor:'#ebebed',alignItems:'center',justifyContent:'center'},
  compact:{paddingHorizontal:21,paddingBottom:20},
  binding:{alignSelf:'center',marginTop:18,marginBottom:32,transform:[{rotate:'-4deg'}],shadowOffset:{width:0,height:10},shadowOpacity:.29,shadowRadius:9,elevation:8},
  spine:{position:'absolute',left:0,top:0,bottom:0,width:10,borderRadius:3,backgroundImage:'linear-gradient(90deg, #ffffff44, #00000044 72%, #ffffff33)'},
  pages:{position:'absolute',right:2,top:2,bottom:1,width:3,backgroundColor:'#ffefd9'},
  entry:{minHeight:54,paddingHorizontal:17,borderRadius:14,fontSize:18,backgroundColor:'#f1f1f2',borderWidth:1,borderColor:'#d4d4d6',color:'#191918',marginBottom:14},
  row:{flexDirection:'row',alignItems:'center'},
  option:{flex:1,minHeight:48,alignItems:'center',justifyContent:'center'},
  ring:{width:'92%',maxWidth:41,aspectRatio:1,borderRadius:24,borderWidth:2,borderColor:'transparent',padding:3},
  color:{flex:1,borderRadius:20,backgroundColor:'#e7e8ed',alignItems:'center',justifyContent:'center'},
  tile:{width:'96%',aspectRatio:1,borderRadius:12,borderWidth:2,borderColor:'transparent',padding:2},
  caption:{fontSize:14,color:'#56565b',textAlign:'center',marginTop:8,marginBottom:18},
  link:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:48,marginBottom:-10},
  linkText:{fontSize:16,fontWeight:'500'},
  action:{
    minHeight:52,paddingHorizontal:16,paddingVertical:12,borderRadius:27,
    alignItems:'center',justifyContent:'center',
  },
  secondaryAction:{backgroundColor:'white',borderWidth:1,borderColor:'#d5d1c8'},
  actionText:{fontSize:18,fontWeight:'600',color:'white',textAlign:'center'},
  actionContent:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  disabled:{opacity:.45},
  pressed:{opacity:.72},
  footer:{paddingHorizontal:22,paddingTop:10,paddingBottom:14,gap:8,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#19191820'},
  loading:{fontSize:16,color:'#5e5b56',textAlign:'center',paddingVertical:15},
  reading:{flex:1,alignItems:'center',justifyContent:'center',gap:14},
  summary:{padding:16,gap:5,borderRadius:16,backgroundColor:'#19191808'},
  summaryTitle:{fontSize:20,fontWeight:'700',color:'#191918'},
  error:{fontSize:15,lineHeight:21,color:'#84233d'},
  scene:{gap:8,marginTop:4},
  sceneTitle:{fontSize:22,fontWeight:'700',color:'#191918'},
  lineRow:{minHeight:64,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8,
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#19191820'},
  speaker:{fontSize:14,fontWeight:'700'},
  lineText:{fontSize:16,lineHeight:22,color:'#191918'},
  editLink:{fontSize:15,fontWeight:'600'},
  divider:{height:1,backgroundColor:'#1919181a',marginVertical:12},
  manageScene:{gap:9,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#19191820'},
  manageActions:{flexDirection:'row',flexWrap:'wrap',gap:7},
  roleChips:{flexDirection:'row',flexWrap:'wrap',gap:7},
  roleRow:{minHeight:58,flexDirection:'row',alignItems:'center',gap:14,
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#19191825'},
  roleName:{fontSize:18,fontWeight:'600',color:'#191918'},
  radio:{width:26,height:26,borderWidth:2,borderRadius:15,alignItems:'center',justifyContent:'center'},
  checkBox:{width:25,height:25,borderWidth:2,borderColor:'#8b8882',borderRadius:5,alignItems:'center',justifyContent:'center'},
});
