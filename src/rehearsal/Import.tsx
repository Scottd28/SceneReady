import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requireNativeModule } from 'expo';
import * as Picker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { openDatabaseSync } from 'expo-sqlite';
import {
  Art, coverDesigns, importPaletteNames, importPaletteOffset, palettes, type Cover,
} from './Artwork';
import { parseScript, type Show } from './importScript';
import type { Line, Scene } from './plan';
import { demos } from './edition';
import { usePreferences } from './preferences';
import { PageTransition } from './Transitions';

const db=openDatabaseSync('library.sqlite');
db.execSync('CREATE TABLE IF NOT EXISTS productions (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
let importSequence=0;
type Stage='name'|'cover'|'source'|'paste'|'reading'|'imported'|'review'|'manage'|'line'|'role'|'ready';
type LineRef={sceneId:string;lineId:string};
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
  const [raw,edit]=useState('');
  const [scenes,setScenes]=useState<Scene[]>([]);
  const [actorRole,chooseRole]=useState('');
  const [lineRef,setLineRef]=useState<LineRef|undefined>(undefined);
  const [error,warn]=useState('');
  const [busy,setBusy]=useState(false);
  const job=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const committed=useRef(false);
  const coverRef=useRef<string|undefined>(undefined);
  coverRef.current=coverImage;
  const roleNames=useMemo(()=>[...new Set(scenes.flatMap(scene=>
    scene.lines.flatMap(line=>line.speaker?[line.speaker]:[])))],[scenes]);
  const selectedPalette=palette;
  const colors=palettes[selectedPalette]??palettes[0];
  const accent=palette===importPaletteOffset+5?'#873855':colors[0];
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
    if(visible){
      committed.current=false;
      job.current++;
      setId(Date.now().toString(36)+'-'+(++importSequence).toString(36));
      setStage('name');setTrail([]);setDirection('forward');
      name('');credit('');pickPalette(importPaletteOffset);pickDesign(0);
      setCoverImage(undefined);setCoverShowTitle(true);coverRef.current=undefined;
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
  function parseText(text:string){
    const result=parseScript(text,id);
    if(!result.roles.length){
      warn('No character dialogue was found. Add a speaker and line, such as MARA: Hello.');
      return false;
    }
    edit(text);
    setScenes(result.scenes);
    chooseRole(result.roles[0]??'');
    warn('');
    return true;
  }
  function startSample(){
    const token=++job.current;
    setBusy(true);
    setDirection('forward');
    setStage('reading');
    if(!trail.includes('source'))setTrail(previous=>[...previous,stage]);
    if(!title.trim())name('Low Tide');
    if(!author.trim())credit('Nora Vale');
    timer.current=setTimeout(()=>{
      if(token!==job.current)return;
      if(parseText(sampleScript))replaceStage('imported');
      else replaceStage('paste');
      setBusy(false);
    },motion?0:420);
  }
  async function readPdf(){
    const token=++job.current;
    setBusy(true);warn('');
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
      const reader=requireNativeModule<{read:(uri:string)=>Promise<string[]>}>('ScriptReader');
      const pages=await reader.read(asset.uri);
      if(token!==job.current)return;
      const text=pages.map((page,index)=>'[Page '+(index+1)+']\n'+page).join('\n');
      if(!text.trim())throw new Error('This PDF contains no selectable text.');
      if(!title.trim())name(asset.name.replace(/\.pdf$/i,''));
      if(parseText(text))replaceStage('imported');
      else{
        warn('No character dialogue was found in this PDF. Paste the script text below or try another file.');
        replaceStage('paste');
      }
    }catch{
      if(token===job.current){
        warn('Couldn’t read selectable text from this PDF. Paste the script below or choose another file.');
        replaceStage('paste');
      }
    }finally{
      if(token===job.current)setBusy(false);
    }
  }
  async function choosePhoto(){
    setBusy(true);warn('');
    let destination:File|undefined;
    try{
      const result=await launchImageLibraryAsync({
        mediaTypes:['images'],allowsEditing:true,aspect:[5,7],quality:0.85,
      });
      if(result.canceled||!result.assets[0])return;
      const source=new File(result.assets[0].uri);
      destination=new File(Paths.document,'cover-'+id+'-'+Date.now()+(source.extension||'.jpg'));
      await source.copy(destination);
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
      case 'name':return action('Choose a cover',()=>{
        if(!title.trim())return warn('Enter a title for your show.');
        go('cover');
      });
      case 'cover':return action('Choose a script',()=>go('source'));
      case 'paste':return action('Read script',()=>{
        if(parseText(raw))replaceStage('imported');
      },'primary',busy);
      case 'reading':return <Text accessibilityLiveRegion="polite" style={s.loading}>Finding scenes and speakers…</Text>;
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
  function stageContent(){
    if(stage==='name')return <>
      <Text style={s.prompt}>What should we call this show?</Text>
      <Text style={s.body}>You can change its title and playwright later.</Text>
      <TextInput autoFocus accessibilityLabel="Show title" placeholder="Show title"
        returnKeyType="next" style={s.field} value={title} onChangeText={name}/>
      <TextInput accessibilityLabel="Playwright" placeholder="Playwright (optional)"
        style={s.field} value={author} onChangeText={credit}/>
      {errorText()}
    </>;
    if(stage==='cover')return <>
      <Text style={s.prompt}>Choose a cover</Text>
      <Text style={s.body}>Give this production its own look. You can change it later.</Text>
      <Art cover={cover} style={s.book}/>
      <Text accessibilityRole="header" style={s.section}>Color</Text>
      <View style={s.paletteGrid}>
        {importPaletteNames.map((label,index)=>{
          const value=importPaletteOffset+index;
          const checked=palette===value;
          return <Pressable key={label} accessibilityRole="radio" accessibilityState={{checked}}
            accessibilityLabel={label+' cover color'} onPress={()=>pickPalette(value)} style={s.paletteChoice}>
            <View style={[s.swatch,{backgroundColor:palettes[value]?.[0]}]}>
              {checked&&<Text style={s.check}>✓</Text>}
            </View>
            <Text style={s.choiceLabel}>{label}</Text>
          </Pressable>;
        })}
      </View>
      <Text accessibilityRole="header" style={s.section}>Artwork</Text>
      <View style={s.designGrid}>
        {coverDesigns.map((label,index)=><Pressable key={label} accessibilityRole="radio"
          accessibilityState={{checked:design===index}} onPress={()=>pickDesign(index)}
          style={[s.designChoice,design===index&&{borderColor:accent,borderWidth:2}]}>
          <View style={[s.designPreview,{backgroundColor:colors[0]}]}>
            <Art cover={{...cover,design:index}} style={StyleSheet.absoluteFill}/>
          </View>
          <Text style={s.choiceLabel}>{label}</Text>
        </Pressable>)}
      </View>
      <View style={s.photoActions}>
        {action(coverImage?'Replace photo cover':'Use a photo',choosePhoto,'secondary',busy)}
        {!!coverImage&&action('Remove photo',()=>{removeCover(coverImage);setCoverImage(undefined);coverRef.current=undefined;setCoverShowTitle(true);},'secondary',busy)}
      </View>
      {!!coverImage&&<Pressable accessibilityRole="checkbox" accessibilityState={{checked:coverShowTitle}}
        onPress={()=>setCoverShowTitle(value=>!value)} style={s.roleRow}>
        <Text style={[s.body,s.flex]}>Include show title on cover</Text>
        <View style={[s.checkBox,coverShowTitle&&{backgroundColor:accent,borderColor:accent}]}>
          {coverShowTitle&&<Text style={s.check}>✓</Text>}
        </View>
      </Pressable>}
      {errorText()}
    </>;
    if(stage==='source')return <>
      <Text style={s.prompt}>How would you like to add it?</Text>
      <Text style={s.body}>PDF import supports selectable text. Scanned PDFs are not read yet.</Text>
      <Art cover={cover} style={s.bookSmall}/>
      {busy?<Text accessibilityLiveRegion="polite" style={s.loading}>Reading script…</Text>:<>
        {action('Choose PDF',readPdf,'primary',Platform.OS==='android'&&Number(Platform.Version)<35)}
        {Platform.OS==='android'&&Number(Platform.Version)<35&&
          <Text style={s.note}>PDF text extraction needs Android 15 or later. You can paste the script instead.</Text>}
        {action('Paste script text',()=>go('paste'),'secondary')}
        {action('Try sample · Low Tide',startSample,'secondary')}
      </>}
      {errorText()}
    </>;
    if(stage==='paste')return <>
      <Text style={s.prompt}>Paste script text</Text>
      <Text style={s.body}>Use a character name before each line, like MARA: Hello. Put stage directions in brackets.</Text>
      <TextInput multiline accessibilityLabel="Script text" autoCorrect={false} editable={!busy}
        placeholder={'SCENE 1\n[The door opens.]\nMARA: Who’s there?\nELI: Just me.'}
        style={[s.field,s.scriptField]} value={raw} onChangeText={edit}/>
      {errorText()}
    </>;
    if(stage==='reading')return <View style={s.reading}>
      <Art cover={cover} style={s.bookSmall}/>
      <Text style={s.prompt}>Reading script</Text>
      <Text accessibilityLiveRegion="polite" style={s.body}>Finding scenes and speakers…</Text>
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
          {!!unassigned&&<Text style={s.note}>{unassigned} {unassigned===1?'line needs':'lines need'} a speaker. Assign one during review.</Text>}
        </View>
        {errorText()}
      </>;
    }
    if(stage==='review')return <>
      <Text style={s.prompt}>Review your script</Text>
      <Text style={s.body}>Edit a line to correct its wording or speaker. Use Manage Scenes to rename, reorder, split or merge scenes.</Text>
      {scenes.map((scene,index)=><View key={scene.id} style={s.scene}>
        <Text accessibilityRole="header" style={s.sceneTitle}>{scene.title||'Untitled scene'}</Text>
        {scene.lines.map(line=><Pressable key={line.id} accessibilityRole="button"
          accessibilityLabel={'Edit '+(line.speaker??'stage direction')+': '+line.text}
          onPress={()=>{setLineRef({sceneId:scene.id,lineId:line.id});go('line');}} style={s.lineRow}>
          <View style={s.flex}>
            <Text style={[s.speaker,{color:accent}]}>{line.speaker??'Stage direction'}</Text>
            <Text style={s.lineText}>{line.text||'Empty line — tap to add text'}</Text>
          </View>
          <Text style={[s.editLink,{color:accent}]}>Edit</Text>
        </Pressable>)}
        {action('＋  Add a line',()=>addLine(scene),'secondary')}
        {index<scenes.length-1&&<View style={s.divider}/>}
      </View>)}
      {!scenes.length&&<Text style={s.note}>No scenes yet. Add a scene to continue.</Text>}
      {errorText()}
    </>;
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
      {action('＋  Add scene',addScene,'secondary')}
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
          {actorRole===role&&<Text style={s.check}>✓</Text>}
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
  const footerContent=footer();

  return <Modal visible={visible} transparent animationType={motion?'none':'slide'} onRequestClose={dismiss}>
    <View style={s.shade} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close script import"
        onPress={dismiss} style={StyleSheet.absoluteFill}/>
      <SafeAreaView style={s.sheet} edges={['bottom']}>
        <View style={s.grabber}/>
        <View style={s.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back"
            disabled={!trail.length||busy} onPress={back} style={s.navButton}>
            <Text style={[s.navText,!trail.length&&s.navDisabled]}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} style={s.navTitle}>{pageTitle[stage]}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close import"
            onPress={dismiss} style={s.navButton}><Text style={s.navText}>×</Text></Pressable>
        </View>
        <KeyboardAvoidingView style={s.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
          <PageTransition key={stage} route={stage} reducedMotion={motion} direction={direction}>
            <ScrollView key={stage} keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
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
    minHeight:54,paddingHorizontal:14,flexDirection:'row',alignItems:'center',
    justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#19191820',
  },
  navButton:{width:48,minHeight:48,alignItems:'center',justifyContent:'center'},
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
  section:{fontSize:20,fontWeight:'700',color:'#191918',marginTop:7},
  paletteGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:10},
  paletteChoice:{width:'31%',minHeight:64,alignItems:'center',justifyContent:'center',gap:5},
  swatch:{width:37,height:37,borderRadius:20,alignItems:'center',justifyContent:'center'},
  check:{fontSize:16,fontWeight:'700',color:'white'},
  choiceLabel:{fontSize:13,color:'#191918',textAlign:'center'},
  designGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},
  designChoice:{width:'31%',minHeight:112,alignItems:'center',justifyContent:'center',gap:5,
    borderWidth:1,borderColor:'#d8d4cb',borderRadius:13,padding:7},
  designPreview:{width:48,height:67,borderRadius:3,overflow:'hidden'},
  photoActions:{gap:8},
  action:{
    minHeight:52,paddingHorizontal:16,paddingVertical:12,borderRadius:27,
    alignItems:'center',justifyContent:'center',
  },
  secondaryAction:{backgroundColor:'white',borderWidth:1,borderColor:'#d5d1c8'},
  actionText:{fontSize:17,fontWeight:'600',color:'white',textAlign:'center'},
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
