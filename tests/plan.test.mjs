import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../src/rehearsal/plan.ts';
import { production } from '../src/rehearsal/sample.ts';

const { scenes, actor } = production;
test('Cue Run resets at each opening, groups answers and keeps only the last cue', () => {
  const steps = plan(scenes, actor, { kind: 'cue' });
  assert.deepEqual(steps.map(s => [s.previous?.id, ...s.lines.map(l => l.id)]), [
    [undefined, 'l2'], ['l3', 'l4'], [undefined, 'l6', 'l7'], ['l9', 'l10'],
  ]);
});
test('Full Scene includes supporting exchanges and closing dialogue', () => {
  const steps = plan(scenes, actor, { kind: 'full', sceneId: 's2' });
  assert.deepEqual(steps.map(s => [s.kind, ...s.lines.map(l => l.id)]), [
    ['actor','l6','l7'], ['cue','l8'], ['cue','l9'], ['actor','l10'], ['cue','l11'],
  ]);
});
test('Cue Run skips scenes without the actor and ignores directions', () => {
  const steps = plan(scenes, 'LEE', { kind: 'cue' });
  assert.deepEqual(steps.map(s => s.previous.id), ['l8', 'l10']);
  assert.equal(plan(scenes, actor, { kind: 'full', sceneId: 's1' }).length, 4);
});

test('double casting switches characters without cueing either of the actor’s roles',()=>{
  for(const mode of [{kind:'cue'},{kind:'full',sceneId:'s1'}]){
    const first=plan(scenes,['JO','SAM'],mode).filter(t=>t.scene.id==='s1');
    assert.deepEqual(first.map(t=>t.lines[0].speaker),['JO','SAM','JO','SAM']);
    assert.deepEqual(first.map(t=>t.switchFrom),[undefined,'JO','SAM','JO']);
    assert.ok(first.every(t=>t.kind==='actor' && !t.previous));
  }
});

test('multiple roles include the union of their scenes and preserve same-role grouping',()=>{
  const steps=plan(scenes,['LEE','JO'],{kind:'cue'});
  assert.deepEqual(steps.map(t=>t.lines.map(l=>l.id)),[['l2'],['l4'],['l6','l7'],['l9'],['l10'],['l11']]);
  assert.equal(steps[3].previous.id,'l8');
  assert.equal(steps[4].previous,undefined);
  assert.equal(steps[4].switchFrom,'LEE');
});

test('stage directions are optional in Full Scene and always excluded from Cue Run',()=>{
  const mode={kind:'full',sceneId:'s1'};
  const steps=plan(scenes,actor,mode,true);
  assert.equal(steps[0].kind,'direction');
  assert.equal(steps[0].lines[0].id,'l1');
  assert.equal(steps[1].previous,undefined);
  assert.deepEqual(steps.slice(1),plan(scenes,actor,mode));
  assert.deepEqual(plan(scenes,actor,{kind:'cue'},true),plan(scenes,actor,{kind:'cue'}));
});
