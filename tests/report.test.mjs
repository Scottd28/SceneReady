import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, tint } from '../src/rehearsal/reportData.ts';
const steps = ['actor','cue','actor','actor'].map(kind => ({kind}));
test('only reached actor turns count, including after restart', () => {
  assert.deepEqual(summarize(steps, [1,2,2,3], [2,2], 78550),
    {total:2, clean:1, portion:0.5, time:'1:18'});
  assert.equal(summarize(steps,[1],[],0).portion,null);
});
test('sample ring reflects prompt use only', () => {
  const {portion} = summarize(steps,[0,1,2,3],[2],78000);
  assert.equal(Math.round(portion*100),67);
  assert.equal(tint(portion),'rgb(255,220,93)');
  assert.equal(tint(1),'rgb(83,238,151)');
});
