import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseScript } from '../src/rehearsal/importScript.ts';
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
