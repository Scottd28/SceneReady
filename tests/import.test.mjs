import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseScript } from '../src/rehearsal/importScript.ts';
import { cueJobs } from '../src/rehearsal/voiceSession.ts';
import { plan } from '../src/rehearsal/plan.ts';

const script = `[Page 1]
Scene 1
JO: Keep the light on.
[Exit Jo.]
LEE: Still there?
KIM: It’s gone.
Jo: Look again.
JO: Behind you.
[Page 2]
Scene II
JO
Found it!`;

test('review keeps page numbers, directions, order and a single role across case changes',()=>{
  const {scenes,roles}=parseScript(script,'a');
  assert.deepEqual(roles,['JO','LEE','KIM']);
  assert.equal(scenes[0].lines[1].speaker,null);
  assert.equal(scenes[1].lines[0].page,2);
  assert.equal(plan(scenes,'JO',{kind:'full',sceneId:scenes[0].id}).length,4);
  const steps=plan(scenes,'JO',{kind:'cue'});
  assert.deepEqual(steps.map(s=>s.previous?.speaker),[undefined,'KIM',undefined]);
  assert.equal(steps[1].lines.length,2);
});
test('empty scripts cannot start rehearsal and separate productions have distinct IDs',()=>{
  assert.deepEqual(parseScript('Scene 1\n[Blackout.]','a').roles,[]);
  assert.notEqual(parseScript(script,'a').scenes[0].id,parseScript(script,'b').scenes[0].id);
});
test('solo spreads keep PDF numbers and group uninterrupted turns without synthesis',()=>{
  const text='[Page 8]\n18\nHere is my key. Here is my hat.\n[Pause]\n'+
    'Another small step '.repeat(20)+'\n[Page 9]\nWHERE NOW\nI can wait.';
  const {scenes,roles}=parseScript(text,'solo',true);
  assert.deepEqual(roles,['Solo']);
  assert.deepEqual(scenes.map(s=>s.title),['Page 8','Page 9']);
  const steps=plan(scenes,roles,{kind:'cue'});
  assert.equal(steps.length,2);
  assert.ok(steps.every(s=>s.lines.every(l=>l.passage)&&!s.switchFrom));
  assert.equal(steps.at(-1).lines[0].page,9);
  assert.ok(steps[0].lines.some(l=>l.text.length>130));
  assert.deepEqual(cueJobs(steps,()=>0),[]);
  assert.equal(steps.flatMap(s=>s.lines.map(l=>l.text)).join(' ').match(/Another/g).length,20);
});
test('ordinary sentences and directions are not character labels',()=>{
  const {scenes,roles}=parseScript("[Page 1]\nSCENE SIX\nJAY. Stay here.\nWe have time. Plenty.\n[Page 2]\n2\n(quietly) We can wait.\nKAI (CONT'D): Really?",'p');
  assert.deepEqual(roles,['JAY','KAI']);
  assert.deepEqual(scenes[0].lines.map(l=>l.speaker),['JAY',null,'JAY','KAI']);
  assert.equal(scenes[0].lines[0].text,'Stay here. We have time. Plenty.');
  assert.equal(scenes[0].lines[2].page,2);
});

test('identical cues share synthesis and replay slots only for the same voice',()=>{
  const {scenes}=parseScript('A: Ready?\nB: Yes.\nA: Ready?\nB: Still here.\nC: Ready?\nB: Fine.','j');
  const steps=plan(scenes,'B',{kind:'full',sceneId:scenes[0].id});
  assert.deepEqual(cueJobs(steps,name=>name==='C'?1:0).map(j=>j.indices),[[0,1,2,3],[4,5]]);
});
test('numbered passages span spreads, excluding both printed folios and book matter',()=>{
  const source=`[Page 1]
Winter Dock
By
A. Example
An imprint of Example Press
[Page 2]
Winter Dock
1
I stood there.
18
On the pier.
19
[Page 3]
The fog lifted.
2
A light.
20
4
A second light.
21
[Page 4]
About the Author:
Publication history.`;
  const result=parseScript(source,'scan',true);
  assert.deepEqual(result.labels,[1,2,4]);
  assert.deepEqual(result.gaps,[4]);
  assert.deepEqual(result.scenes.map(s=>s.title),['Scene 1','Scene 2','Scene 4']);
  assert.deepEqual(result.scenes[0].lines.map(l=>l.page),[2,2,3]);
  assert.equal(result.scenes.at(-1).lines.at(-1).text,'A second light.');
  assert.ok(parseScript(source,'raw',true,false).scenes[0].lines[0].text.includes('Winter Dock'));
});

test('named scene boundaries override page changes and retain source page numbers',()=>{
  const {scenes}=parseScript('[Page 2]\nScene 7\nRain fell\n[Page 3]\nall night.\nScene 8\nThen it stopped.','s',true);
  assert.deepEqual(scenes.map(s=>s.title),['Scene 7','Scene 8']);
  assert.deepEqual(scenes[0].lines.map(l=>l.page),[2,3]);
});
