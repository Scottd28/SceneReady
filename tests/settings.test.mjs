import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, scope, scales } from '../src/rehearsal/settings.ts';
import { production } from '../src/rehearsal/sample.ts';

test('setup retains eligible scenes and adjusts selection after changing roles',()=>{
  const { scenes } = production;
  const both=scope(scenes,['JO','LEE'],'s2');
  assert.deepEqual(both.available.map(s=>s.id),['s1','s2']);
  assert.equal(both.selected.id,'s2');
  assert.equal(scope(scenes,['LEE'],'s1').selected.id,'s2');
  assert.equal(scope(scenes,[]).selected,undefined);
});

test('setup defaults to hidden lines, Full Scene, normal speed and half a second',()=>{
  assert.deepEqual(defaults,{cue:false,lines:false,directions:false,speed:1,delay:0.5});
  assert.ok(scales.speed.includes(defaults.speed));
  assert.ok(scales.delay.includes(defaults.delay));
});
