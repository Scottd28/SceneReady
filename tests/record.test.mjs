import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as comparison from '../src/rehearsal/voiceSession.ts';

// Exercise the real hook against simulated native events, without mic access.
function harness(local=false,supported=true){
  const events={}, calls=[], exports={}, refs=[];
  let cursor=0;
  const recognition={
    addListener:(name,fn)=>{events[name]=fn;},
    supportsOnDeviceRecognition:()=>supported,
    getMicrophonePermissionsAsync:async()=>({granted:true}),
    start:options=>calls.push(options),
    stop:()=>calls.push('stop'),abort:()=>calls.push('abort'),
  };
  const modules={
    './whisper':{
      whisperInstalled:()=>local,
      createTake:(_,activity)=>({
        start:async()=>{events.activity=activity;calls.push('microphone');},
        cancel:()=>calls.push('cancel'),
        finish:async()=>{calls.push('decode');return 'Local take';},
      }),
    },
    'react-native':{Platform:{OS:'ios'},AppState:{currentState:'active'}},
    'expo-speech':{isSpeakingAsync:async()=>false,stop:async()=>{}},
    'expo-speech-recognition':{
      ExpoSpeechRecognitionModule:recognition,
      useSpeechRecognitionEvent:(name,fn)=>{events['hook:'+name]=fn;},
    },
    react:{
      useRef:value=>refs[cursor++]??={current:value},
      useState:value=>{
        const ref=modules.react.useRef(value);
        return [ref.current,v=>{ref.current=v;}];
      },
      useEffect:()=>{},
    },
    './voiceSession':comparison,
  };
  const source=readFileSync(new URL('../src/rehearsal/speech.ts',import.meta.url),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  Function('exports','require',outputText)(exports,key=>modules[key]??{});
  return {calls,render:()=>{cursor=0;return exports.useSpeech();},emit:(name,data)=>{
    events[name]?.(data);
    events['hook:'+name]?.(data);
  }};
}
test('manual Record starts once and Next waits for final speech across pauses',async()=>{
  const {calls,render,emit}=harness();
  const log=[];
  await render().record(text=>log.push(text));
  assert.equal(calls.length,1);
  assert.equal(calls[0].requiresOnDeviceRecognition,true);
  assert.equal(calls[0].continuous,true);
  assert.equal(calls[0].recordingOptions.persist,false);
  emit('result',{isFinal:true,results:[{transcript:'My shoes'}]});
  assert.equal(render().listening,true);
  render().finish(()=>log.push('advanced'));
  assert.equal(calls[1],'stop');
  assert.deepEqual(log,[]);
  emit('result',{isFinal:true,results:[{transcript:'are wet.'}]});
  emit('end');
  assert.deepEqual(log,['My shoes are wet.','advanced']);
  assert.equal(render().listening,false);
});
test('cancel discards late speech and a queued advance',async()=>{
  const {render,emit}=harness();
  await render().record(()=>assert.fail());
  render().finish(()=>assert.fail());
  render().cancel();
  emit('result',{isFinal:true,results:[{transcript:'Late'}]});
  emit('end');
  assert.equal(render().listening,false);
});
test('unsupported offline service offers a model without starting cloud recognition',async()=>{
  const {calls,render}=harness(false,false);
  await render().record(()=>assert.fail());
  assert.equal(render().offer,true);
  assert.deepEqual(calls,[]);
});
test('local recording works with system recognition disabled and saves before Next',async()=>{
  const {calls,render}=harness(true,false);
  await render().record(text=>calls.push(text));
  assert.equal(render().listening,true);
  render().finish(()=>calls.push('advanced'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['microphone','decode','Local take','advanced']);
});
test('cancelling a local take never transcribes it',async()=>{
  const {calls,render}=harness(true,false);
  await render().record(()=>assert.fail());
  render().cancel();
  assert.deepEqual(calls,['microphone','cancel']);
});
test('five seconds after speech advances a partial turn and flags it for review',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {calls,render,emit}=harness();
  const results=[];
  await render().record((heard,dropped)=>results.push({heard,dropped}),{
    expected:'Rain on the roof',advance:()=>results.push('advance')
  });
  t.mock.timers.tick(6000);
  assert.equal(calls.length,1);
  emit('result',{isFinal:true,results:[{transcript:'Rain'}]});
  t.mock.timers.tick(4000);
  emit('volumechange',{value:4});
  t.mock.timers.tick(4999);
  assert.equal(calls.length,1);
  t.mock.timers.tick(1);
  assert.equal(calls[1],'stop');
  emit('end');
  assert.deepEqual(results,[{heard:'Rain',dropped:true},'advance']);
  assert.equal(comparison.attemptNotes([],[{...results[0],index:0,script:'Rain on the roof'}])[0].category,'Dropped');
});
test('Whisper advances once after a pause and a complete response is never dropped',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {render,emit}=harness(true,false);
  const results=[];
  await render().record((text,drop)=>results.push(drop),{expected:'Local take',advance:()=>results.push('advance')});
  emit('activity');
  t.mock.timers.tick(5000);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(results,[false,'advance']);
});
test('cancel during a dramatic pause disarms the timer',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {calls,render,emit}=harness(true,false);
  await render().record(()=>assert.fail(),{expected:'Local take',advance:()=>assert.fail()});
  emit('activity');
  render().cancel();
  t.mock.timers.tick(7000);
  assert.deepEqual(calls,['microphone','cancel']);
});
