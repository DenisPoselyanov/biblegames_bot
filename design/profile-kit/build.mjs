// Standalone illustration study. Run with node design/profile-kit/build.mjs <output-directory>.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { svg, landscape, traveller, portrait, frame, motifs } from './vector.mjs';
import { presets } from './presets.mjs';

const out = process.argv[2];
if (!out) throw new Error('Provide an output directory, e.g. .local/profile-art');
await mkdir(out, { recursive: true });
if (new Set(presets.map(p => p.id)).size !== presets.length) throw new Error('Duplicate preset id');
for (const p of presets) {
  if (![...p.palette, ...p.cloak, p.rim].every(c => /^#[0-9a-f]{6}$/i.test(c)) ||
      p.palette.length !== 6 || p.cloak.length !== 3 || !Number.isInteger(p.stars) || p.stars < 0 || p.stars > 200 ||
      !Object.hasOwn(motifs, p.motif) || !/^[a-z-]+$/.test(p.id) || /[<>&]/.test(p.title + p.reward)) {
    throw new Error('Invalid preset: ' + p.id);
  }
  const scenery = landscape(p);
  const assets = {
    background: svg('0 0 800 450',p.title,scenery),
    cover: svg('0 0 800 450',p.title,scenery+traveller(p)),
    avatar: svg('0 0 128 128','Мандрівник',portrait(p)+frame(p)),
    frame: svg('0 0 128 128','Рамка',frame(p)),
    badge: svg('0 0 128 128',p.reward,`<circle cx="64" cy="64" r="59" fill="${p.cloak[0]}"/>
      <g transform="translate(64 64)">${motifs[p.motif]}</g>${frame(p)}`),
  };
  for (const [type, content] of Object.entries(assets)) {
    await writeFile(join(out, p.id+'-'+type+'.svg'),content);
  }
}

const cards = presets.map(({id, title}) => `<section><h2>${title}</h2><img src="${id}-cover.svg" alt="${title}">
  <div>${['avatar','frame','badge'].map((type,i) => `<figure><img src="${id}-${type}.svg" alt="">
    <figcaption>${['Аватар','Рамка','Відзнака'][i]}</figcaption></figure>`).join('')}</div></section>`);
await writeFile(join(out, 'index.html'), `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Стежками Біблії · Зразки</title>
<style>
body{background:#0a0918;color:#f6f4ff;font:14px system-ui;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:20px;margin:20px}
section>img{width:100%;border-radius:18px}div{display:flex;justify-content:space-around}
figure{margin:16px 0;text-align:center}figure img{width:clamp(60px,20vw,86px);display:block;margin:0 auto 6px}
</style><body>${cards.join('')}</body></html>`);
