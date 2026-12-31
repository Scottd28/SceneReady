import test from 'node:test';
import assert from 'node:assert/strict';
import { saveProfile } from '../src/rehearsal/profile.ts';

test('renaming preserves the picture, replacement commits before cleanup, removal restores initials',async()=>{
  let profile={name:'Jo',photo:'old.jpg'};
  const events=[];
  const copy=async uri=>{events.push(uri);return 'new.jpg';};
  const commit=value=>{profile=value;events.push('saved');};
  const remove=name=>events.push('delete '+name);
  await saveProfile(' Jo Li ',profile.photo,undefined,copy,commit,remove);
  assert.deepEqual(profile,{name:'Jo Li',photo:'old.jpg'});
  await saveProfile(profile.name,profile.photo,'picked.jpg',copy,commit,remove);
  assert.equal(profile.photo,'new.jpg');
  await saveProfile(profile.name,profile.photo,'',copy,commit,remove);
  assert.equal(profile.photo,'');
  assert.deepEqual(events,['saved','picked.jpg','saved','delete old.jpg','saved','delete new.jpg']);
});

test('failed profile update discards only the uncommitted photo copy',async()=>{
  const removed=[];
  await assert.rejects(saveProfile('Jo','old.jpg','picked.jpg',async()=>'new.jpg',
    ()=>{throw Error('storage full');},name=>removed.push(name)));
  assert.deepEqual(removed,['new.jpg']);
});
