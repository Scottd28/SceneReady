import { quietGain } from './voiceSession';
import { AudioModule, setAudioModeAsync } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';

export type Pack='TINY'|'BASE';
function pack(name:Pack){
  const base=name==='BASE';
  const directory=new Directory(Paths.document,base?'whisper-base-en-v1':'whisper-en-v1');
  const files=[base?'base.pte':'tiny.pte','tokenizer.json','vad.pte'].map(file=>new File(directory,file));
  const sizes=[base?266793216:183194496,2405679,1827808];
  return {directory,files,sizes};
}
export function hasPack(name:Pack){
  const {files,sizes}=pack(name);
  return files.every((file,i)=>file.exists&&file.size===sizes[i]);
}
export function whisperInstalled(){return hasPack('BASE')||hasPack('TINY');}
export function removeWhisper(name:Pack){
  const {directory}=pack(name);
  if(directory.exists)directory.delete();
}

function runtime(){
  const engine=require('react-native-executorch') as typeof import('react-native-executorch');
  engine.setTelemetryEnabled(false);
  return engine;
}

export async function installWhisper(signal:AbortSignal,progress:(label:string)=>void,name:Pack='TINY'){
  const {directory,files,sizes}=pack(name);
  const config=runtime().models.speechToText.WHISPER.EN[name].XNNPACK_INT8;
  const urls=[config.modelPath,config.tokenizerPath,config.vadModel.modelPath];
  directory.create({idempotent:true});
  let completed=0;
  for(const [i,file] of files.entries()){
    if(signal.aborted)return;
    const size=sizes[i]!;
    if(!file.exists||file.size!==size){
      if(file.exists)file.delete();
      const temp=new File(directory,'partial');
      if(temp.exists)temp.delete();
      try{
        const url=urls[i];
        if(typeof url!=='string')throw Error('Unavailable model');
        await File.downloadFileAsync(url,temp,{signal,onProgress:({bytesWritten})=>{
          if(!signal.aborted)progress('Whisper · '+Math.floor((completed+bytesWritten)/1048576)+' of '+(name==='BASE'?259:179)+' MiB');
        }});
        if(signal.aborted)return;
        if(temp.size!==size)throw Error('Incomplete model');
        await temp.move(file);
      }finally{
        const partial=new File(directory,'partial');
        if(partial.exists)partial.delete();
      }
    }
    completed+=size;
  }
}

async function decode(samples:Float32Array,signal:AbortSignal){
  const engine=runtime();
  const name=hasPack('BASE')?'BASE':'TINY';
  const {files}=pack(name);
  const config=engine.models.speechToText.WHISPER.EN[name].XNNPACK_INT8;
  const path=(i:number)=>decodeURIComponent(files[i]!.uri.slice(7));
  const model=await engine.createWhisperSpeechToText({...config,modelPath:path(0),
    tokenizerPath:path(1),vadModel:{...config.vadModel,modelPath:path(2)}});
  const stop=()=>model.transcribeStop();
  try{
    if(signal.aborted)return '';
    signal.addEventListener('abort',stop);
    return await model.transcribe(samples,{language:'en'});
  }finally{
    signal.removeEventListener('abort',stop);
    model.dispose();
  }
}

// Keep a take in RAM only. No script prompt is passed to the recognizer.
export function createTake(interrupted:()=>void,activity:()=>void){
  const stream=new AudioModule.AudioStream({sampleRate:16000,channels:1,encoding:'float32'});
  const chunks:Float32Array[]=[];
  let active=true;
  let count=0;
  let floor=0.0006;
  const buffer=stream.addListener('audioStreamBuffer',event=>{
    if(!active)return;
    if(event.sampleRate!==16000||event.channels!==1){interrupted();return;}
    const chunk=new Float32Array(event.data).slice();
    let power=0;
    for(const value of chunk)power+=value*value;
    const rms=Math.sqrt(power/chunk.length);
    // Follow background level slowly and keep soft speech in quiet rooms.
    if(rms>Math.max(0.0015,Math.min(0.006,3*floor)))activity();
    floor+=(rms-floor)*(rms<floor?0.2:0.003);
    chunks.push(chunk);
    count+=chunk.length;
  });
  const status=stream.addListener('audioStreamStatus',event=>{
    if(active&&!event.isStreaming)interrupted();
  });
  function close(){
    if(!active)return;
    active=false;
    buffer.remove();status.remove();
    stream.stop();
    void setAudioModeAsync({allowsRecording:false,playsInSilentMode:true}).catch(()=>{});
  }
  return {
    async start(){
      await stream.start();
      if(!active)stream.stop();
    },
    cancel(){close();chunks.length=0;},
    async finish(signal:AbortSignal,review?:(samples:Float32Array)=>void){
      close();
      if(count<3200)return '';
      const samples=new Float32Array(count);
      let offset=0,peak=0;
      for(const chunk of chunks){
        samples.set(chunk,offset);offset+=chunk.length;
        for(const value of chunk)peak=Math.max(peak,Math.abs(value));
      }
      chunks.length=0;
      const gain=quietGain(peak);
      if(!gain)return '';
      if(gain>1)for(let i=0;i<samples.length;i++)samples[i]=samples[i]!*gain;
      const text=await decode(samples,signal);
      if(text&&!signal.aborted)review?.(samples);
      return text;
    },
  };
}
