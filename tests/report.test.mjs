import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineKey, highlightFor, markFor, summarize, tint, reachedLines } from '../src/rehearsal/reportData.ts';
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
test('grouped lines count individually, excluding repeats and supporting cues',()=>{
  const turns=[{kind:'actor',lines:[{},{}]},{kind:'cue',lines:[{}]}];
  assert.equal(reachedLines(turns,[0,1,0,99]),2);
  assert.equal(reachedLines(turns,[]),0);
});
test('Westminster labels apply independently to spans and clear for misrecognition',()=>{
  const note={category:'Needs review',marks:{1:'Paraphrased',7:'Skipped'},confirmed:[7]};
  assert.equal(markFor(note,1),'Paraphrased');
  assert.equal(markFor(note,3),'Needs review');
  assert.equal(markFor(note,7),undefined);
  assert.equal(lineKey.length,6);
});

test('transcript colors describe alignment without confirming an error',()=>{
  const note={category:'Needs review',marks:{7:'Paraphrased',8:'Stumbled'},confirmed:[9]};
  const part={offset:0,count:1,heard:'blue'};
  assert.equal(highlightFor(note,part),'Swapped words');
  assert.equal(highlightFor(note,{...part,count:0}),'Added words');
  assert.equal(highlightFor(note,{...part,heard:''}),'Skipped');
  assert.equal(highlightFor(note,{...part,offset:7}),'Paraphrased');
  assert.equal(highlightFor(note,{...part,offset:8}),'Stumbled');
  assert.equal(highlightFor(note,{...part,offset:9}),undefined);
  assert.equal(markFor(note,0),'Needs review');
});
