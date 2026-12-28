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

test('only the landscape, sky, atmosphere and event affect a cover',()=>{
  const covers=new Set();
  for(const background in catalog.background)for(const sky in catalog.sky)
  for(const air in catalog.air)for(const event in catalog.event){
    const {cover}=compose({...base,background,sky,air,event});
    assert.doesNotMatch(cover,/undefined|NaN|Infinity|<image|<script/);
    covers.add(cover.slice(cover.indexOf('</title>')));
  }
  assert.equal(covers.size,2880);
  for(const traveler in catalog.traveler)assert.equal(compose({...base,traveler}).cover,compose(base).cover);
  const old={background:'aurora',gear:'amber',decor:'sheaf',traveler:base.traveler,frame:base.frame,badge:base.badge};
  assert.deepEqual(compose(old),compose(base));
  assert.throws(()=>compose({...old,gear:'bad'}));
});

test('open sky keeps a static fallback and exports motion only for this event',()=>{
  for(const background in catalog.background){
    const {cover,animated}=compose({...base,background,event:'open'});
    assert.doesNotMatch(cover,/@keyframes/);
    assert.match(animated,/prefers-reduced-motion: no-preference/);
    assert.match(animated,/class="wing"/);
    assert.doesNotMatch(animated,/<script|<image|href=/);
    if(['lake','coast','oasis','islands','portico','falls'].includes(background))assert.match(animated,/class="water"/);
    else assert.doesNotMatch(animated,/class="water"/);
  }
  for(const event of ['quiet','solo','choir'])assert(!compose({...base,event}).animated);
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
  assert.match(await readFile(join(dir,'profile.html'),'utf8'),/function horizon/);
  const awards=await readFile(join(dir,'trophies.html'),'utf8');
  assert.match(awards,/"cairn-s15":"<svg/);
  assert.doesNotMatch(awards,/NaN|>undefined|\/\*LIBRARY\*\//);
  assert(!html.includes('/*LIBRARY*/'));
  assert.equal((await readdir(join(dir,'frames'))).length,20);
  assert.equal((await readdir(join(dir,'badges'))).length,50);
  assert.equal((await readdir(join(dir,'examples'))).length,10);
  const sample=join(dir,'examples','open');
  build(join(dir,'copy'),join(sample,'recipe.json'));
  for(const type of ['cover','frame','avatar','badge','animated']){
    const actual=await readFile(join(dir,'copy',type+'.svg'),'utf8');
    assert.equal(actual,await readFile(join(sample,type+'.svg'),'utf8'));
    assert.doesNotMatch(actual,/undefined|NaN|Infinity|<script|<image|href=|data:image/);
  }
});
