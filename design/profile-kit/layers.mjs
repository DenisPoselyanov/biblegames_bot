import { landscape, portrait, traveller, repeat, star } from './vector.mjs';
import { objects } from './objects.mjs';
import { presets } from './presets.mjs';
import { background, traveler } from './catalog.mjs';

const place=(name,x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})">${objects[name]}</g>`;
const dunes=(front,back)=>`<path fill="${back}" d="M0 249Q130 300 460 252T800 251V398H0Z"/>
 <path fill="${front}" d="M0 329Q360 247 800 318V399H0Z"/>
 <path fill="#ffe49c" opacity=".42" d="M200 298Q450 256 800 316Q488 278 200 298"/>`;
const pillars=repeat(5,i=>`<path fill="#efb479" d="M${550+37*i} 244v-90h19v90Z"/><path fill="#955770" d="M${550+37*i} 244v-90h8v90Z"/>`);
const hall=pillars+'<path d="M529 155 632 104 740 155Z M530 244H739V251H530Z" fill="#ffda8e"/>';
const cliff='<path fill="#833e53" d="M800 42 743 51 723 124 650 129 641 161 591 172 598 255 800 272Z"/><path d="M743 51 723 124 650 129 641 161 591 172 598 255 627 185 674 173 689 141 745 135Z" fill="#fa9764"/>';
const tent='<path d="M548 265 602 166 671 265Z" fill="#f69959"/><path d="M602 166 692 187 750 265H671Z" fill="#7f485e"/><path d="M583 265 602 202 623 265Z" fill="#ffeaa1"/>';
const worlds={
  sunrise:[0,''],harbor:[1,''],aurora:[2,''],
  storm:[1,'<path fill="#fff6d8" d="M604 0 513 94 553 89 487 183 587 72 547 74Z"/>'],
  harvest:[0,dunes('#b56c40','#eca954')+repeat(9,i=>place('sheaf',430+i*38,270+i%2*19,.64))],
  garden:[0,dunes('#1e5f53','#449579')+place('almond',656,182,2)+place('olive',551,231,1.1)],
  canyon:[0,dunes('#a55545','#e98054')+cliff],
  desert:[1,dunes('#603457','#9c5362')+tent+star(603,75,13)],
  sinai:[0,'<path fill="#785374" d="M390 250 570 96 643 47 790 251Z"/><path fill="#ffcc90" d="M390 250 570 96 643 47 551 164 584 104Z"/>'],
  river:[0,'<path d="M516 274Q623 211 800 249V280Z" fill="#215a55"/>'+place('palm',671,194,1.8)+place('palm',589,221,1)],
  temple:[2,hall],
  gates:[1,dunes('#694475','#b86d65')+'<path fill="#294c91" d="M530 256V125H581V152H687V125H738V256H671V210Q636 154 600 210V256Z"/><path d="M531 140H580M689 140H737M531 158H737" stroke="#ffcc81" stroke-width="6"/>'],
  well:[0,dunes('#947150','#d7aa6f')+place('olive',667,186,2)+place('jar',571,278,1.2)],
  columns:[1,pillars],star:[1,dunes('#392e5e','#563d6f')+tent+star(602,69,37)],
  road:[0,dunes('#b66f63','#f7b466')+'<path d="M620 249Q343 298 531 345T468 411H701Q490 360 545 323T620 249Z" fill="#f9cf8b"/>'],
  cedars:[0,dunes('#173b4e','#245547')+repeat(6,i=>place('cypress',511+i*52,196-i%3*19,1.6+i%3*.45))],
  tomb:[0,dunes('#78445a','#b76c54')+cliff+'<path fill="#fff4c1" d="M641 260V212Q670 169 700 212V260Z"/><circle cx="735" cy="225" r="37" fill="#ad7880"/>'],
  deck:[1,'<path d="M690 310V0H704V310M535 307H800V316H535M558 310H569V388H558M680 310H695V390H680" fill="#512b38"/><path d="M684 10Q560 116 577 157L684 181Z" fill="#ffd49a"/>'],
  pearl:[0,star(577,72,23)+star(612,48,9)],
};
const palettes={
  storm:'13182d 3d5274 b6bfd2 556081 242944 407990',
  harvest:'975987 f3a673 ffdf88 c28654 72566e e4ab50',
  garden:'227b95 98d4be fbe7a9 429687 1a535c 56c5c7',
  canyon:'743253 e97154 ffc46f bd6355 632846 b87051',
  desert:'090d36 373779 cd758d 734067 2d234f b3697e',
  river:'317dad 99d4d0 fce5a8 639e88 22586d 7accc6',
  well:'816aa6 ffa281 ffdda4 ba805d 584063 d29a5e',
  columns:'593878 c56892 ffca7e 98506f 352851 a375a8',
  cedars:'073444 267373 c7e59d 318178 14495a 4a9793',
  pearl:'326ca4 8dd7e0 ffe7b0 8497bd 394684 63ced9',
};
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
  const data={background:{},traveler:{},portrait:{},objects};
  for(const id in background){
    const [base,landmark]=worlds[id];
    const p={...presets[base],landmark,boat:id==='harbor',city:['aurora','pearl'].includes(id),aurora:id==='aurora'};
    if(palettes[id])p.palette=palettes[id].split(' ').map(c=>'#'+c);
    data.background[id]=landscape(p);
  }
  for(const id in traveler)[data.traveler[id],data.portrait[id]]=character(outfits[id]);
  return data;
}
