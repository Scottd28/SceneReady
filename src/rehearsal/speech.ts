import { createTake, whisperInstalled, installWhisper } from './whisper';
import { createAudioPlayer } from 'expo-audio';
import { clip } from './reverb';
import { combineSpeech, matchesTurn, droppedEnding } from './voiceSession';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { requireNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as recognition, useSpeechRecognitionEvent } from 'expo-speech-recognition';

const android=Platform.OS==='android'?requireNativeModule<{
  playCue:(text:string,speed:number)=>Promise<boolean>;stopCue:()=>Promise<void>;
}>('ScriptReader'):null;
const unavailable='Audio unavailable. Follow the text cue.';
const noMic='System speech recognition is unavailable offline.';
function reason(code:string){
  switch(code){
    case 'no-speech':return 'No speech detected. Check your microphone input and retry.';
    case 'not-allowed':return 'Check microphone and speech permissions in Settings.';
    case 'service-not-allowed':return 'Check Dictation and installed English language data.';
    case 'busy':return 'Speech recognition is still stopping. Retry in a moment.';
    case 'network':return 'The local speech service disconnected.';
    case 'audio-capture':return 'Speech capture failed. Check your microphone input.';
    default:return noMic;
  }
}
export async function authorizeHandsFree(){
  try{
    if(!whisperInstalled()&&((android&&Number(Platform.Version)<33)||!recognition.supportsOnDeviceRecognition()))return false;
    return (await recognition.requestMicrophonePermissionsAsync()).granted;
  }catch{return false;}
}
let playback:ReturnType<typeof createAudioPlayer>|undefined;
let generation=0;
let capturing=false;
let aborting=false;
let stopped=Promise.resolve();
const waiting=new Set<()=>void>();
async function waitForIdle(token:number){
  await stopped;
  if(capturing&&token===generation){
    // A timeout fails closed. It never counts as a completed turn.
    await new Promise<void>(resolve=>{
      function finish(){clearTimeout(timeout);waiting.delete(finish);resolve();}
      const timeout=setTimeout(finish,2000);
      waiting.add(finish);
    });
  }
  return !capturing&&generation===token&&AppState.currentState==='active';
}
function silence(){
  generation++;
  playback?.remove();playback=undefined;
  if(capturing&&!aborting){aborting=true;recognition.abort();}
  stopped=android?android.stopCue():Speech.stop();
  return stopped;
}
recognition.addListener('end',()=>{
  capturing=false;aborting=false;
  for(const finish of waiting)finish();
});

export function useSpeech(review?:(samples:Float32Array)=>void){
  const systemVoice=useRef<string|undefined>(undefined);
  const [status,set]=useState('');
  const [listening,listen]=useState(false);
  const [playing,play]=useState(false);
  const starting=useRef(false);
  const [countdown,count]=useState(0);
  const warning=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  function clearPause(){
    clearTimeout(quiet.current);
    clearTimeout(warning.current);
    count(0);
  }
  const quiet=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const turn=useRef<{expected:string;advance:()=>void;timedOut?:boolean}|undefined>(undefined);
  function activity(){
    const current=turn.current;
    if(!current||current.timedOut||auto.current?.stopping)return;
    clearPause();
    function tick(left:number){
      if(current!==turn.current)return;
      count(left);
      if(left>1)warning.current=setTimeout(()=>tick(left-1),1000);
    }
    warning.current=setTimeout(()=>tick(3),2000);
    quiet.current=setTimeout(()=>{
      if(current!==turn.current||AppState.currentState!=='active')return;
      current.timedOut=true;
      finish();
    },5000);
  }
  const [offer,offerWhisper]=useState(false);
  const [busy,setBusy]=useState(false);
  const task=useRef<AbortController|undefined>(undefined);
  const take=useRef<ReturnType<typeof createTake>|undefined>(undefined);
  function unavailableSpeech(message:string){
    offerWhisper(!whisperInstalled());
    set(message);
  }
  async function download(){
    if(task.current)return;
    const controller=task.current=new AbortController();
    setBusy(true);set('Downloading Whisper…');
    try{
      await installWhisper(controller.signal,set);
      if(controller.signal.aborted)return;
      offerWhisper(false);set('Whisper ready. Tap Record, then Stop to transcribe.');
    }catch{if(!controller.signal.aborted)set('Download failed. Retry when connected.');}
    finally{if(task.current===controller){task.current=undefined;setBusy(false);}}
  }
  async function completeTake(local:ReturnType<typeof createTake>,next?:()=>void){
    const controller=task.current=new AbortController();
    const save=receive.current;
    const current=turn.current;
    turn.current=undefined;
    receive.current=undefined;
    take.current=undefined;
    listen(false);setBusy(true);set('Transcribing on device…');
    try{
      const text=await local.finish(controller.signal,review);
      if(controller.signal.aborted||AppState.currentState!=='active')return;
      if(text)save?.(text,!!current?.timedOut&&droppedEnding(current.expected,text));
      set(text?'Transcript saved · Tap Next to continue':'No speech detected. Check your microphone input.');
      if(next)next();
      else if(text&&current?.timedOut)current.advance();
    }catch{if(!controller.signal.aborted)set('Whisper could not transcribe this take. Retry or use Next.');}
    finally{if(task.current===controller){task.current=undefined;setBusy(false);}}
  }
  const pendingNext=useRef<(()=>void)|undefined>(undefined);
  const finishTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  function finish(next?:()=>void){
    clearPause();
    if(take.current){void completeTake(take.current,next);return;}
    const session=auto.current;
    if(!session)return;
    if(next)pendingNext.current=next;
    if(session.stopping)return;
    session.stopping=true;
    set('Finishing…');
    finishTimer.current=setTimeout(()=>{
      if(auto.current!==session)return;
      keepFinal();
      cancel();
      set('Microphone timed out. Try again or use Next.');
    },5000);
    recognition.stop();
  }
  const auto=useRef<{expected?:string;advance?:()=>void;final:string;stopping:boolean}|undefined>(undefined);
  const receive=useRef<((text:string,dropped?:boolean)=>void)|undefined>(undefined);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  function keepFinal(){
    if(auto.current?.final&&receive.current)receive.current(auto.current.final);
  }
  function cancel(){
    clearPause();turn.current=undefined;
    task.current?.abort();task.current=undefined;
    take.current?.cancel();take.current=undefined;
    setBusy(false);offerWhisper(false);
    starting.current=false;
    pendingNext.current=undefined;
    clearTimeout(finishTimer.current);
    auto.current=undefined;
    receive.current=undefined;
    clearTimeout(timer.current);
    listen(false);play(false);set('');
    void silence().catch(()=>{});
  }
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{if(state!=='active')cancel();});
    return ()=>{sub.remove();cancel();};
  },[]);
  useSpeechRecognitionEvent('audiostart',()=>{
    if(receive.current&&!take.current)set(auto.current?.advance?'Listening · 5s pause advances':'Listening · Tap Stop when done');
  });
  useSpeechRecognitionEvent('volumechange',event=>{
    if(auto.current&&event.value>1)activity();
  });
  useSpeechRecognitionEvent('result',event=>{
    const text=event.results[0]?.transcript.trim();
    const session=auto.current;
    if(session&&text){
      activity();
      const combined=combineSpeech(session.final,text);
      if(event.isFinal)session.final=combined;
      if(session.expected&&!session.stopping&&matchesTurn(session.expected,combined)){
        finish();
      }
    }
  });
  useSpeechRecognitionEvent('error',event=>{
    if(take.current)return;
    clearPause();turn.current=undefined;
    clearTimeout(finishTimer.current);
    pendingNext.current=undefined;
    keepFinal();
    auto.current=undefined;
    if(receive.current){
      const message=reason(event.error);
      if(event.error==='not-allowed'||event.error==='no-speech')set(message);
      else unavailableSpeech(message);
    }
    receive.current=undefined;
    listen(false);
  });
  useSpeechRecognitionEvent('end',()=>{
    if(take.current)return;
    clearPause();
    const current=turn.current;
    turn.current=undefined;
    clearTimeout(finishTimer.current);
    const next=pendingNext.current;
    pendingNext.current=undefined;
    const session=auto.current;
    auto.current=undefined;
    if(session?.final&&receive.current){
      receive.current(session.final,!!current?.timedOut&&droppedEnding(current.expected,session.final));
      if(next&&AppState.currentState==='active')next();
      else if(current?.timedOut&&AppState.currentState==='active')current.advance();
      else if(!session.advance)set('Transcript saved · Tap Next to continue');
      else if(session.expected&&AppState.currentState==='active'&&matchesTurn(session.expected,session.final))session.advance();
      else set('Mic off · Record again or use Next');
    }else if(next&&AppState.currentState==='active')next();
    else if(receive.current)set('No transcript. Try again or use Next.');
    receive.current=undefined;
    listen(false);
  });
  function speak(text:string,speed=1,delay=0,finished?:()=>void,cached?:string){
    cancel();
    const token=generation;
    play(true);set('Preparing cue…');
    function done(ok:boolean){
      if(token!==generation)return;
      playback?.remove();playback=undefined;
      play(false);set(ok?'':unavailable);
      if(ok&&AppState.currentState==='active')finished?.();
    }
    timer.current=setTimeout(async()=>{
      try{
        if(!await waitForIdle(token))return done(false);
        set('Playing cue');
        if(cached&&clip(cached).exists){
          const player=playback=createAudioPlayer(clip(cached).uri,{updateInterval:80});
          player.addListener('playbackStatusUpdate',status=>{
            if(player!==playback)return;
            if(status.error)done(false);
            else if(status.didJustFinish)done(true);
          });
          player.play();
          return;
        }
        if(android)return done(await android.playCue(text,speed));
        const voice=systemVoice.current??(await Speech.getAvailableVoicesAsync()).find(v=>v.language==='en-US')?.identifier;
        if(!voice||token!==generation)return done(false);
        systemVoice.current=voice;
        Speech.speak(text,{voice,rate:speed,useApplicationAudioSession:false,
          onDone:()=>done(true),onError:()=>{systemVoice.current=undefined;done(false);},onStopped:()=>done(false)});
      }catch{done(false);}
    },delay*1000);
  }
  async function record(save:(text:string,dropped?:boolean)=>void,handsFree?:{expected:string;advance:()=>void}){
    if(listening&&!handsFree)return finish();
    if(starting.current||task.current)return;
    if((playing&&!handsFree)||(capturing&&!aborting)){set('Wait for audio to stop, then try again.');return;}
    const token=generation;
    starting.current=true;
    set('Checking microphone…');
    try{
      const local=whisperInstalled();
      if(!local&&((android&&Number(Platform.Version)<33)||!recognition.supportsOnDeviceRecognition()))return unavailableSpeech(noMic);
      offerWhisper(false);
      let permission=await recognition.getMicrophonePermissionsAsync();
      if(token!==generation)return;
      if(!permission.granted&&permission.canAskAgain){
        permission=await recognition.requestMicrophonePermissionsAsync();
        if(token!==generation)return;
      }
      if(!permission.granted)return set('Allow microphone access in Settings or use Next.');
      if(token!==generation||AppState.currentState!=='active')return;
      if(!await waitForIdle(token)){
        if(token===generation)set('Audio is still stopping. Tap Record to retry.');
        return;
      }
      if(!android&&await Speech.isSpeakingAsync())return set('Wait for the cue to finish.');
      if(token!==generation||capturing||AppState.currentState!=='active')return;
      turn.current=handsFree?{...handsFree}:undefined;
      if(local){
        const session=createTake(()=>{
          if(token!==generation)return;
          cancel();set('Microphone interrupted. Check the input and try again.');
        },activity);
        take.current=session;receive.current=save;
        set('Starting microphone…');
        await session.start();
        if(token!==generation)return;
        listen(true);set(handsFree?'Listening · 5s pause advances':'Recording · Stop to transcribe');
        return;
      }
      auto.current={...handsFree,final:'',stopping:false};
      receive.current=save;
      capturing=true;
      listen(true);set('Starting microphone…');
      recognition.start({lang:'en-US',requiresOnDeviceRecognition:true,continuous:true,
        volumeChangeEventOptions:{enabled:!!handsFree,intervalMillis:100},interimResults:true,recordingOptions:{persist:false}});
    }catch{
      if(token!==generation)return;
      clearPause();turn.current=undefined;
      take.current?.cancel();take.current=undefined;
      auto.current=undefined;capturing=false;receive.current=undefined;listen(false);
      unavailableSpeech('Could not start recording. Check microphone input and permissions.');
    }
    finally{if(token===generation)starting.current=false;}
  }
  return {offer,busy,download,speak,cancel,finish,keepFinal,record,listening,playing,status:countdown?`Continuing in ${countdown}…`:status};
}
