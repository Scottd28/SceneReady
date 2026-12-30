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
