import { Directory, File, Paths } from 'expo-file-system';
import { cueJobs } from './voiceSession';
import type { Step } from './plan';
import { wave } from './wave';

const root=new Directory(Paths.document,'reverb-1');
const clips=new Directory(Paths.cache,'reverb-clips-1');
const names=['backbone.pte','decoder.pte','tokenizer.json','female.json','male.json'];
const files=names.map(name=>new File(root,name));
export function hasReverbFiles(){return root.exists||clips.exists;}
export function installed(){return files.every(file=>file.exists&&file.size>0);}
export function removeReverb(){
  if(root.exists)root.delete();
  if(clips.exists)clips.delete();
}
function runtime(){
  const engine=require('react-native-executorch') as typeof import('react-native-executorch');
  engine.setTelemetryEnabled(false);
  return engine;
}
export async function installReverb(signal:AbortSignal,progress:(message:string)=>void){
  const model=runtime().models.textToSpeech.REVERB.XNNPACK_8DA8W;
  const urls=[model.modelPaths.backbone,model.modelPaths.codecDecoder,model.tokenizerPath,
    model.voices!.en_female_narrator,model.voices!.en_male_narrator_1];
  root.create({idempotent:true});
  for(const [i,file] of files.entries()){
    if(signal.aborted)return;
    if(file.exists&&file.size)continue;
    progress('Downloading '+(i+1)+' of '+files.length);
    const temp=new File(root,'partial');
    if(temp.exists)temp.delete();
    try{
      await File.downloadFileAsync(urls[i]!,temp,{signal,onProgress:({bytesWritten})=>
        progress('File '+(i+1)+' of 5 · '+Math.round(bytesWritten/1e6)+' MB')});
      if(signal.aborted)return;
      if(!temp.size)throw Error('Empty download');
      await temp.move(file);
    }finally{
      // move() updates the File object's URI. Only remove the partial path.
      const leftover=new File(root,'partial');
      if(leftover.exists)leftover.delete();
    }
  }
}

export function clip(name:string){return new File(clips,name);}
export async function prepare(steps:Step[],speed:number,voice:(speaker:string)=>number,
  signal:AbortSignal,progress:(message:string)=>void){
  clips.create({idempotent:true});
  const [backbone,codecDecoder,tokenizerPath,female,male]=files.map(file=>decodeURIComponent(file.uri.slice(7))) as [string,string,string,string,string];
  const audio:Record<number,string>={};
  const cues=cueJobs(steps,voice);
  if(!cues.length)return audio;
  type TTS=import('react-native-executorch').ReverbTextToSpeech<'female'|'male'>;
  let tts:TTS|undefined;
  const stop=()=>tts?.synthesizeStop();
  signal.addEventListener('abort',stop);
  try{
    for(const [i,cue] of cues.entries()){
      if(signal.aborted)break;
      progress('Preparing cue '+(i+1)+' of '+cues.length);
      const key=JSON.stringify([cue.text,cue.voice,speed,'xnnpack-v0.11.1-v1']);
      const marker=new File(clips,'key.txt');
      marker.writeSync(key);
      const digest=marker.md5;
      marker.delete();
      if(!digest)throw Error('Cue key unavailable');
      const name=digest+'.wav';
      const file=clip(name);
      if(!file.exists||file.size<=44){
        tts??=await runtime().createReverbTextToSpeech({name:'reverb',modelPaths:{backbone,codecDecoder},
          tokenizerPath,voices:{female,male}});
        if(signal.aborted)break;
        const chunks:Float32Array[]=[];
        for await(const part of tts.synthesize(cue.text,{language:'en',voice:cue.voice,speed})){
          if(signal.aborted)break;
          chunks.push(part.audio.slice());
        }
        if(signal.aborted)break;
        if(!chunks.length)throw Error('No audio');
        const partial=clip(name+'.partial');
        await partial.write(wave(chunks));
        await partial.move(file);
      }
      for(const index of cue.indices)audio[index]=name;
      // Yield during large cache hits too so Cancel remains responsive.
      if(i%16===15)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return audio;
  }finally{signal.removeEventListener('abort',stop);tts?.dispose();}
}
