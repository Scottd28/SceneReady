import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describe, dayKey, matches, week } from '../src/rehearsal/history.ts';
import { plan } from '../src/rehearsal/plan.ts';
import { production } from '../src/rehearsal/sample.ts';

const at=new Date(2026,0,3,0,1).getTime();
const edition={showId:production.id,title:production.title,label:'Cue Run',
  steps:plan(production.scenes,['JO','SAM'],{kind:'cue'})};
const row=describe({id:'run1',at,edition,notes:[{index:0,category:'Called line'}]});

test('history indexes each role and scene once and combines filters',()=>{
  assert.deepEqual(row.roles,['JO','SAM']);
  assert.equal(row.scenes.length,2);
  assert.ok(matches(row,{mode:'Cue Run',note:'Called line',production:production.id},' depot '));
  assert.ok(matches(row,{note:'any'},'sam'));
  assert.ok(!matches(row,{production:'different'},production.title));
  assert.ok(!matches(row,{mode:'Full Scene'},''));
  assert.ok(!matches(row,{note:'Skipped'},''));
  assert.ok(!matches({...row,tags:[]},{note:'any'},''));
});

test('weekly stacks respect local calendar boundaries, year changes and previous weeks',()=>{
  const earlier={...row,at:new Date(2025,11,27,23,59).getTime()};
  const rows=[row,row,earlier];
  const current=week(rows,0,at);
  assert.equal(current.length,7);
  assert.equal(current[0].key,'2025-12-28');
  assert.equal(current[6].key,dayKey(at));
  assert.equal(current[6].items.length,2);
  assert.equal(current.flatMap(d=>d.items).length,2);
  assert.deepEqual(week(rows,-1,at)[6].items,[earlier]);
});
test('phrase labels are included in history filters',()=>{
  const summary=describe({id:'r',at,edition,notes:[{index:0,category:'Needs review',marks:{2:'Paraphrased'}}]});
  assert.ok(matches(summary,{note:'Paraphrased'},''));
});
