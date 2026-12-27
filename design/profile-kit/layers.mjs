import { portrait, traveller, repeat } from './vector.mjs';
import { objects } from './objects.mjs';
import { presets } from './presets.mjs';
import { traveler } from './catalog.mjs';

const outfits={
  pilgrim:[0],sailor:[1],cartographer:[2],elder:[0,'723549 ae5148 f8ad70','silver'],
  guide:[1,'183d36 447258 f6c870','dark'],weaver:[0,'7e333c d27045 fff4c2','braid'],
  seeker:[1,'153d5d 299b9b ecc266','bun'],scholar:[2,'41245e 8449a1 ffe88f','braid'],
  keeper:[0,'154743 65ad97 ffe5a2','hood'],messenger:[1,'212d64 5479ae f49a57','braid'],
};
function character([base,colors,style]){
  const p={...presets[base],lantern:false,pack:false,cloak:colors?colors.split(' ').map(c=>'#'+c):presets[base].cloak};
  let hair='#392235', highlight='#7a4334';
  if(style==='silver'){hair='#d1c1ba';highlight='#fff4d9';p.hairFront='<path fill="#e1d4c7" d="M40 61Q67 95 90 61Q83 95 66 94Q43 89 40 61"/>'}
  if(style==='braid'){
    hair=base===1?'#913929':'#612c29';highlight='#c46c45';
    p.hairBack=repeat(8,i=>`<circle cx="${-16-i*3}" cy="${-173+i*10}" r="${11-i*.7}" fill="${hair}"/>`);
    p.hairFront=repeat(6,i=>`<circle cx="${35-i}" cy="${58+i*8}" r="${8-i*.5}" fill="${hair}"/>`);
  }
  if(style==='bun'){p.hairBack='<circle cx="-21" cy="-223" r="18" fill="#392235"/>';p.hairFront='<circle cx="40" cy="24" r="15" fill="#392235"/>'}
  if(style==='hood'){
    p.hairBack='<path fill="#91c7a1" d="M27-203Q-26-255-42-184L-56-120Q-24-121 15-146L-5-177Z"/>';
    p.hairFront='<path fill="#91c7a1" d="M24 82Q8 9 64 9Q112 10 103 83L89 72Q93 37 64 29Q34 35 39 72Z"/>';
  }
  const tint=s=>s.replaceAll('#392235',hair).replaceAll('#7a4334',highlight)
    .replace(/#(ffd18c|ffcb91|fac18a)/g,style==='dark'||style==='bun'?'#bf744c':'$&');
  return [tint(traveller(p)),tint(portrait(p))];
}

export function layers(){
  const data={traveler:{},portrait:{},objects};
  for(const id in traveler)[data.traveler[id],data.portrait[id]]=character(outfits[id]);
  return data;
}
