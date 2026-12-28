import { lantern, compass, repeat } from './vector.mjs';

// All symbols share a 100 × 100 artboard centered on the origin.
const gold='#ffd480', ivory='#fff2be', wood='#a75737', brass='#d98943', green='#55bb92', sea='#57c8de';
const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
const line=(stroke,d,width=4)=>`<path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="${stroke}" d="${d}" stroke-width="${width}"/>`;
const disk=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const move=(x,y,s,a,body)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${body}</g>`;
const sprig=(color)=>line(green,'M0 39V-18')+repeat(3,i=>move(0,27-i*15,1,0,
  path(color,'M0 0Q-22-1-21-17Q-7-16 0 0M0 0Q22-1 21-17Q7-16 0 0')))+path(color,'M0-16Q-12-27 0-42Q12-27 0-16');
const flower=color=>repeat(3,i=>move((i-1)*19,i===1?-6:9,.8,(i-1)*14,
  line(green,'M0 31V-14')+repeat(5,j=>move(0,-17,1,j*72,disk(0,-8,8,color)))+disk(0,-17,5,gold)));
const basket=path(wood,'M-38 0H38L28 29Q0 39-28 29Z')+line(gold,'M-38 0H38M-31 14H31M-28 25H28');
const fruit=(color)=>repeat(6,i=>disk([-21,0,21,-11,11,0][i],[-8,-8,-8,-20,-20,-30][i],10,color)+disk([-24,-3,18,-14,8,-3][i],[-11,-11,-11,-23,-23,-33][i],3,ivory))+basket;
const bag=path(wood,'M-32 32V-15Q-32-35 0-35T32-15V32Z')+path(brass,'M-32-16H32V0L0 12-32 0Z')+line(gold,'M0 2V14',8);
const roll=path(ivory,'M-12-30H12V32H-12Z')+line(brass,'M-13-30H13M-13 31H13M-12 0H12',7);
const rock=path('#9197bc','M-34 9-21-8 10-11 31-5 36 8 7 12Z')+path('#ded6dc','M-34 9-21-8 10-11-6 3Z');
const beast=(color,ears)=>path(color,'M-29 33Q-37 4-18-5L-17-19H20L18 0Q33 24 26 33Z')+
  path(color,ears)+path(ivory,'M-9 2 2 10 12 2 4 29Z')+disk(-8,-9,3,'#29182a')+disk(10,-9,3,'#29182a')+disk(1,-3,3,'#542632');
const tree=path(wood,'M-8 40-3-18H4L9 40Z')+line(wood,'M-15-14 0 10 19-19',5);
const crown=color=>tree+disk(-16,-13,19,color)+disk(17,-12,18,color)+disk(0,-21,21,color)+disk(6,-28,10,ivory);
const boot=path(wood,'M-14-30H9L7 12Q28 13 26 28H-15Z')+line(gold,'M-14-21H9M-14 27H26');
const scrolls=move(-10,0,.9,14,roll)+move(12,1,.9,22,roll);
export const objects={
  ...Object.fromEntries(['amber','copper','ice','emerald','amethyst'].map((id,i)=>[id,
    move(0,5,2,0,lantern.replace('#fff7bf',[ivory,'#ffad78',sea,'#6bffbf','#deafff'][i]).replace('#f1ac4c',[brass,wood,'#c3dcff',green,'#bd85e8'][i]))])),
  backpack:bag+line('#713739','M-22 16V26M22 16V26',6),
  satchel:line(gold,'M-30 1Q0-78 30 1')+move(0,6,.86,0,bag),
  blanket:move(0,0,1,70,roll.replace(ivory,sea)),scroll:scrolls,
  book:path(ivory,'M-38-25Q-16-32 0-19Q17-32 38-25V27Q16 20 0 31Q-20 20-38 27Z')+line(brass,'M0-18V29M-28-10H-10M10-10H28M-28 2H-10M10 2H28',3),
  compass,flask:disk(0,10,27,wood)+line(brass,'M0-14V-27',17)+line(gold,'M-9-32H9M-21 3 0 21 21 3'),
  boots:move(-17,-3,.94,0,boot)+move(8,6,.94,0,boot),
  harp:line(gold,'M-26-31Q-12-22 23-34L8 32Q-31 18-26-31Z',7)+line(ivory,'M-12-23V15M-2-24V21M9-27V26',2),
  cloak:path('#9d72dc','M-30 32-20-16Q0-51 20-16L33 32 8 24 0-9-9 25Z')+disk(0,-10,6,gold),
  map:path(ivory,'M-38-23-12-32 10-21 38-30V23L10 32-12 21-38 30Z')+line(brass,'M-12-31V20M10-20V30')+line('#c55341','M-30 11-19-12 4 8 27-16'),
  codex:path('#b64641','M-24-34H25V33H-24Z')+line(gold,'M-14-34V32M-2-13H16M-2-4H16'),
  spyglass:line(wood,'M-29 22 28-19',15)+line(brass,'M0 1 30-21',23)+line(gold,'M22-33 38-11',7),
  pouch:disk(0,10,27,brass)+path(wood,'M-10-9-21-32H20L10-9Z')+line(gold,'M-15-10H15'),
  lamp:path(gold,'M-38-6Q-5 3 29-8Q33 32-11 21Z')+disk(27,1,11,brass)+path(ivory,'M-32-9Q-43-22-28-37Q-18-17-32-9'),
  bread:fruit(brass),grapes:fruit('#926ad5'),figs:fruit('#db7991'),olives:fruit('#89b461'),
  fish:repeat(2,i=>move(0,i*26-13,.91,0,path(i?sea:ivory,'M-39 0Q-10-26 20 0L38-14V14L20 0Q-10 26-39 0')+disk(-22,-2,3,'#10223c'))),
  olive:crown('#64935e'),almond:crown('#f798a7'),
  cypress:tree+path(green,'M-13 14Q-21-6 0-45Q18-9 12 14L0 22Z'),
  palm:tree+repeat(6,i=>move(0,-16,1,i*60,path(green,'M0 0Q8-37 34-20L18-13 24-21Z'))),
  vine:line(wood,'M-33 34V-24H33V34M-40-18H40',6)+move(1,0,.73,0,fruit('#9869d1').replace(basket,''))+line(green,'M-36-26Q-10-6 6-25T36-22',6),
  poppies:flower('#ff5a52'),lilies:flower(ivory),lavender:flower('#b497ff'),fern:sprig(green),
  sheaf:repeat(3,i=>move((i-1)*6,0,.87,(i-1)*22,sprig(gold)))+line(wood,'M-12 13H12'),
  sign:line(wood,'M0-36V39',9)+path(brass,'M-36-26H20L39-11 20 4H-36Z')+line(gold,'M-29-13H16'),
  fire:path('#f56634','M0 26Q-40 19-19-18L-13-6 4-42Q38 18 0 26')+path(ivory,'M0 23Q-15 10 1-11Q18 12 0 23')+line(brass,'M-29 36 29 23M-29 23 29 36',7),
  jar:path('#ca694c','M-15-31H15Q8-19 21-10Q34 6 13 33H-13Q-34 6-21-10Q-8-19-15-31Z')+line(gold,'M-16-32H16M-22-2H22M-22 7H22'),
  chest:line(wood,'M-35 11H35',40)+line(brass,'M-35-15H35',22)+line(gold,'M-35-2H35M-24-26V31M24-26V31M0-6V8',6),
  cairn:move(0,25,1,0,rock)+move(0,5,.75,0,rock)+move(0,-11,.5,0,rock),
  cat:beast('#d29353','M-17-18-20-36-2-19 18-36 20-17Z')+line('#d29353','M21 27Q47 29 34 4',8),
  dove:path(ivory,'M-39 21-17 0-31-31Q4-19 3-3L19-17 34-11 21-6Q9 30-20 15Z')+disk(21,-13,2,wood),
  lamb:disk(0,9,25,ivory)+beast('#e9c896','M-17-17-38-23-22-7 18-14 35-25 17-23Z')+disk(0,-22,12,ivory),
  fox:beast('#d66b32','M-18-18-30-38 0-18 28-38 19-18Z')+line('#eb9145','M18 29Q44 27 34-4',12)+disk(34,-4,7,ivory),
  hare:beast('#b78164','M-17-14Q-31-55-9-38L1-18Q13-57 19-35L17-13Z'),
  bench:line(wood,'M-29 28V-4M28 28V-4',10)+line(brass,'M-39-7H39',13),
  milestone:path('#a4a6be','M-24 34-16-18Q0-43 17-18L24 34Z')+line(ivory,'M-9-4H9M0-13V8'),
  barrel:path(wood,'M-22-34H22Q31 0 22 34H-22Q-31 0-22-34')+line(gold,'M-23-19H23M-23 19H23',6),
  rope:repeat(4,i=>`<circle r="${10+i*8}" fill="none" stroke="${brass}" stroke-width="6"/>`)+line(gold,'M4 1 33 28'),
  nets:repeat(5,i=>move(0,i*10-20,1,0,line(ivory,'M-31-6-16 5 0-6 16 5 31-6',3)))+line(brass,'M-32-27H32M-31-26V20M31-26V20'),
};
