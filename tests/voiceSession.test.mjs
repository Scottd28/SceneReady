import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../src/rehearsal/plan.ts';
import { wave } from '../src/rehearsal/wave.ts';
import { reviewCounts, contextFor, phrases, coverage, quietGain, soloRange, afterPlayback, attemptNotes, combineSpeech, comparePassage, matchesTurn, outcomes, spokenCue, reviewNotes } from '../src/rehearsal/voiceSession.ts';
const scenes=[{id:'s',title:'Jetty',lines:[
  ['Jo','Is it here?'],['Sam','Almost.'],['Lee','Look up.'],['Jo','There!'],['Jo','I see it.']
].map(([speaker,text],id)=>({speaker,text,id:String(id)}))}];
test('synthesis never reads the answer or repeats an already played cue',()=>{
  const full=plan(scenes,'Jo',{kind:'full',sceneId:'s'});
  const cues=plan(scenes,'Jo',{kind:'cue'});
  assert.deepEqual(full.map((_,i)=>spokenCue(full,i)),[undefined,'Almost.','Look up.',undefined]);
  assert.deepEqual(cues.map((_,i)=>spokenCue(cues,i)),[undefined,'Look up.']);
  assert.equal(spokenCue([full.at(-1)],0),'Look up.');
});
test('transcripts are ungraded, ordered, and keep prompt history',()=>{
  assert.deepEqual(reviewNotes([3,3],new Map([[3,'There'],[0,'Here']])),[
    {index:0,category:'Needs review',heard:'Here'},
    {index:3,category:'Called line',heard:'There'},
  ]);
  assert.deepEqual(reviewNotes([],new Map()),[]);
});
test('require a complete turn, not silence, a prefix, or a guessed ending',()=>{
  const script="We’re here.\nIs that the light?";
  assert.ok(matchesTurn(script,"we're here is that the LIGHT"));
  for(const text of ['','we’re here','is that the light','we are near is that the light','we’re here is that a light']){
    assert.equal(matchesTurn(script,text),false);
  }
  assert.equal(matchesTurn('…','…'),false);
});
test('separate attempts, matches, visible answers, prompts and unknown speech',()=>{
  const base={script:'Look up!',heard:'look up',index:2,visible:false,prompted:false};
  assert.deepEqual(outcomes([base,{...base,prompted:true},{...base,visible:true},
    {...base,heard:'look'},{...base,heard:undefined}]),
    {total:5,recorded:4,matched:3,independent:1,assisted:2});
});
test('Reverb chunks form one 24 kHz mono PCM file with clipped amplitudes',()=>{
  const bytes=wave([new Float32Array([-2,0]),new Float32Array([1])]);
  const v=new DataView(bytes.buffer);
  assert.equal(v.getUint32(24,true),24000);
  assert.equal(v.getUint32(40,true),6);
  assert.equal(v.getInt16(44,true),-32767);
  assert.equal(v.getInt16(48,true),32767);
});
test('recognition segments can be cumulative or separate after a pause',()=>{
  assert.equal(combineSpeech('Look up.', 'look up now'), 'look up now');
  assert.equal(combineSpeech('Look up.', 'There!'), 'Look up. There!');
  assert.equal(combineSpeech('I', 'inside'), 'I inside');
});
test('only different words are marked and original punctuation stays intact',()=>{
  const {left,right}=comparePassage('Look, up!\nThere it is.', 'look up here it is now');
  assert.equal(left.map(t=>t.text).join(''),'Look, up!\nThere it is.');
  assert.deepEqual(left.filter(t=>t.changed).map(t=>t.text),['There']);
  assert.deepEqual(right.filter(t=>t.changed).map(t=>t.text),['here','now']);
});
test('mic-off playback never listens and waits at actor turns',()=>{
  assert.equal(afterPlayback(false,false,true),'advance');
  assert.equal(afterPlayback(true,false,true),'wait');
  assert.equal(afterPlayback(false,false,false),'wait');
  assert.equal(afterPlayback(true,false,false),'wait');
  assert.equal(afterPlayback(false,true,false),'advance');
  assert.equal(afterPlayback(true,true,false),'listen');
});
test('an exact match is not flagged and a later clean retry preserves the prompted attempt',()=>{
  const base={index:2,script:'Look up!',visible:false,prompted:false,heard:'look up'};
  assert.deepEqual(attemptNotes([],[base]),[]);
  assert.deepEqual(attemptNotes([2],[{...base,prompted:true,heard:'look'},base]),
    [{index:2,category:'Called line',heard:'look'}]);
});
test('one take can cover multiple solo passages despite a transcription difference',()=>{
  const lines=['We followed the river','past the broken bridge','until we reached town.'].map((text,i)=>({text,id:String(i),speaker:'Solo',passage:true}));
  const [turn]=plan([{id:'s',title:'River',lines}],'Solo',{kind:'cue'});
  assert.equal(turn.lines.length,3);
  // Existing reports still contain one step per old display passage.
  const steps=lines.map(line=>({...turn,lines:[line]}));
  const heard='We follow the river past the broken bridge until we reached town.';
  assert.deepEqual(soloRange(steps,0,heard),{end:2,heard,extra:''});
  assert.equal(soloRange(steps,0,'We followed the river past the broken').end,0);
  assert.equal(soloRange(steps,0,'We followed the river past the broken bridge').end,1);
  assert.equal(soloRange(steps,0,'We followed the river and went another way.').extra,'and went another way.');
  const attempt={index:0,endIndex:2,heard,script:lines.map(l=>l.text).join(' '),visible:false,prompted:false};
  assert.equal(attemptNotes([],[attempt])[0].endIndex,2);
  assert.equal(outcomes([attempt]).recorded,1);
});
test('continuation never crosses a scene, a cue or a role change',()=>{
  const step={scene:{id:'a'},kind:'actor',lines:[{text:'Follow me',speaker:'Solo',passage:true}]};
  const next={...step,lines:[{...step.lines[0],text:'past the silver gate'}]};
  const heard='Follow me past the silver gate';
  for(const other of [{...next,scene:{id:'b'}},{...next,previous:{}},{...next,kind:'cue'},{...next,lines:[{...next.lines[0],speaker:'Jo'}]}]){
    assert.equal(soloRange([step,other],0,heard).end,0);
  }
});
test('tap targets pair only the differing words and preserve the script',()=>{
  const text='Open the red gate.\nCome back.';
  const parts=phrases(text,'Open a blue gate. Come right back.');
  assert.equal(parts.map(p=>p.script).join(''),text);
  assert.deepEqual(parts.filter(p=>p.changed).map(p=>[p.script.trim(),p.heard]),[['the red','a blue'],['','right']]);
  assert.equal(phrases('Take it home','Take home').find(p=>p.changed).heard,'');
});
test('coverage gives partial credit and a correction affects only the selected retry',()=>{
  const attempt={index:0,script:'Bring the rope back',heard:'Bring the coat back'};
  const offset=phrases(attempt.script,attempt.heard).find(p=>p.changed).offset;
  const notes=[{index:0,heard:attempt.heard,confirmed:[offset]}];
  assert.deepEqual(coverage([attempt,attempt,{...attempt,heard:undefined}],notes),{total:8,matched:6,confirmed:1});
  assert.deepEqual(coverage([{script:"Cuz I’m goin’",heard:"Because I'm going"}],[]),{total:3,matched:3,confirmed:0});
});
test('long monologues retain differences past the former matrix limit',()=>{
  const start='here '.repeat(510);
  assert.equal(phrases(start+'tomorrow',start+'today').find(p=>p.changed).heard,'today');
});
test('quiet gain is bounded, skips silence and leaves loud recordings alone',()=>{
  assert.equal(quietGain(0),0);
  assert.equal(quietGain(0.01),6);
  assert.equal(quietGain(0.9),1);
});
test('context shows nearby wording and keeps insertions out of the script',()=>{
  const parts=phrases('Open the door now','Open the blue door now');
  const addition=parts.find(p=>p.changed);
  assert.deepEqual(contextFor(parts,addition.offset),{before:'Open the',after:'door now'});
  const long=phrases('one '.repeat(30)+'red'+' two'.repeat(30),'one '.repeat(30)+'blue'+' two'.repeat(30));
  const context=contextFor(long,long.find(p=>p.changed).offset);
  assert.ok(context.before.startsWith('… '));
  assert.ok(context.after.endsWith(' …'));
});
test('manual wording earns partial credit on one retry and preserves recognition',()=>{
  const take={index:3,script:'Find my blue coat',heard:'Find that green coat'};
  const difference=phrases(take.script,take.heard).find(p=>p.changed);
  const note={index:3,heard:take.heard,corrections:{[difference.offset]:'my green'}};
  assert.deepEqual(coverage([take,take],[note]),{total:8,matched:4,confirmed:1});
  assert.equal(note.heard,'Find that green coat');
  assert.equal(take.heard,note.heard);
});
test('unverified recognition never counts as a confirmed wording mistake',()=>{
  const attempt={index:0,script:'Walk to the back door',heard:'Run to the front door'};
  const [one,two]=phrases(attempt.script,attempt.heard).filter(p=>p.changed);
  const note={index:0,heard:attempt.heard};
  assert.deepEqual(reviewCounts([attempt],[note]),{pending:2,wording:0,recognition:0});
  assert.deepEqual(reviewCounts([attempt],[{...note,verified:[one.offset],confirmed:[two.offset]}]),
    {pending:0,wording:1,recognition:1});
  assert.deepEqual(reviewCounts([attempt],[{...note,corrections:{[one.offset]:'Walk'}}]),
    {pending:1,wording:0,recognition:1});
});
test('temporary Whisper take uses its original mono 16 kHz rate',()=>{
  const bytes=wave([new Float32Array(16000)],16000);
  const view=new DataView(bytes.buffer);
  assert.equal(view.getUint32(24,true),16000);
  assert.equal(view.getUint32(28,true),32000);
  assert.equal(bytes.length,32044);
});

test('aligned pages preserve both source texts including punctuation and spacing',()=>{
  const script='Take the red key.\nLock the door.';
  const transcript='Well, take  the blue key. Lock it! ';
  const parts=phrases(script,transcript);
  assert.equal(parts.map(p=>p.script).join(''),script);
  assert.equal(parts.map(p=>p.transcript).join(''),transcript);
});
