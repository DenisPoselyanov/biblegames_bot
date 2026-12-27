import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as catalog from './catalog.mjs';
import { createComposer } from './compose.mjs';

const base=Object.values(catalog.recipes)[0];
import { layers } from './layers.mjs';
const data=layers();
const { compose }=createComposer(catalog,data);

test('every character fits each of five lanterns, other gear, and the empty slot',()=>{
  for(const traveler of Object.keys(catalog.traveler)){
    for(const gear of Object.keys(catalog.choices.gear)){
      const {cover}=compose({...base,traveler,gear,decor:'none'});
      assert.doesNotMatch(cover,/undefined|NaN|Infinity/);
      assert(cover.includes(data.traveler[traveler]));
      if(gear!=='none')assert(cover.includes(data.objects[gear]));
    }
  }
});

test('every choice can be applied independently and invalid ids are rejected',()=>{
  for(const [slot,list] of Object.entries(catalog.choices)){
    for(const id of Object.keys(list)){
      for(const svg of Object.values(compose({...base,[slot]:id})))assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
    }
    assert.throws(()=>compose({...base,[slot]:'invalid'}));
  }
  assert.throws(()=>compose({...base,extra:1}));
  assert.throws(()=>compose({}));
});

test('offline export includes each asset and replays the same recipe byte for byte',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'journey-art-'));
  const build=(...args)=>execFileSync(process.execPath,[fileURLToPath(new URL('./library.mjs',import.meta.url)),...args]);
  build(dir);
  const html=await readFile(join(dir,'index.html'),'utf8');
  assert(!html.includes('/*LIBRARY*/'));
  assert.equal((await readdir(join(dir,'frames'))).length,20);
  assert.equal((await readdir(join(dir,'badges'))).length,50);
  assert.equal((await readdir(join(dir,'examples'))).length,10);
  const sample=join(dir,'examples','aurora');
  build(join(dir,'copy'),join(sample,'recipe.json'));
  for(const type of ['cover','frame','avatar','badge']){
    const actual=await readFile(join(dir,'copy',type+'.svg'),'utf8');
    assert.equal(actual,await readFile(join(sample,type+'.svg'),'utf8'));
    assert.doesNotMatch(actual,/undefined|NaN|Infinity|<script|<image|href=|data:image/);
  }
});
