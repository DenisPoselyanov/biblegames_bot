import { place } from './places.mjs';
import { horizon } from './horizon.mjs';
// Usage: node library.mjs OUTPUT_DIR [recipe.json]. Local Node, no dependencies.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as catalog from './catalog.mjs';
import { coin, trophy } from './trophy.mjs';
import { createComposer } from './compose.mjs';

const out=process.argv[2];
if(!out) throw Error('Provide a dedicated output folder');
import { layers } from './layers.mjs';
const files=layers();
const {thumbnail,compose,normalize}=createComposer(catalog,files);
const save=async (dir,name,value)=>{
  const path=join(out,dir);
  await mkdir(path,{recursive:true});
  await writeFile(join(path,name),value);
};
async function exportLook(dir,input){
  const recipe=normalize(input);
  for(const [kind,svg] of Object.entries(compose(recipe))) await save(dir,kind+'.svg',svg);
  await save(dir,'recipe.json',JSON.stringify(recipe,null,2)+'\n');
}
if(process.argv[3]){
  await exportLook('',JSON.parse(await readFile(process.argv[3],'utf8')));
} else {
  for(const [group,list] of Object.entries({...catalog.choices,gear:catalog.gear,decor:catalog.decor})){
    for(const id of Object.keys(list)){
      if(id==='none')continue;
      await save(group==='traveler'?'portraits':group==='sky'?'skies':group+'s',id+'.svg',thumbnail(group,id));
      if(group==='traveler')await save('travelers',id+'.svg',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">'+files.traveler[id]+'</svg>');
    }
  }
  for(const [id,recipe] of Object.entries(catalog.examples)) await exportLook('examples/'+id,recipe);
  const template=await readFile(new URL('./studio.html',import.meta.url),'utf8');
  const script='const catalog='+JSON.stringify(catalog)+';const files='+JSON.stringify(files)+';'+place.toString()+';'+horizon.toString()+';'+createComposer.toString();
  await save('','index.html',template.replace('/*LIBRARY*/',()=>script));
  const profile=await readFile(new URL('./profile.html',import.meta.url),'utf8');
  await save('','profile.html',profile.replace('/*LIBRARY*/',()=>script));
  const art={};
  for(const motif of ['compass','scroll','lamp','fire','cairn']){
    for(const place of [1,2,3])art[motif+'-'+place]=trophy(motif,{place});
    for(const series of [5,15])art[motif+'-s'+series]=trophy(motif,{series});
  }
  for(const place of [1,2,3])art['coin-'+place]=coin(place);
  const awards=await readFile(new URL('./trophies.html',import.meta.url),'utf8');
  await save('','trophies.html',awards.replace('/*LIBRARY*/',()=>'const art='+JSON.stringify(art)+';'));
  await save('','catalog.json',JSON.stringify(catalog.choices,null,2)+'\n');
}
console.log('Exported to '+out);
