// Standalone illustration study. Run with node design/profile-kit/build.mjs <output-directory>.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { presets } from './presets.mjs';

const out = process.argv[2];
if (!out) throw new Error('Provide an output directory, e.g. .local/profile-art');
await mkdir(out, { recursive: true });
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const svg = (size, title, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${size}" role="img"><title>${title}</title>${content}</svg>\n`;
const gradient = (id, stops) => `<linearGradient id="${id}" x2="0" y2="1">${stops.map((color,i) =>
  `<stop offset="${i/(stops.length-1)}" stop-color="${color}"/>`).join('')}</linearGradient>`;
const glow = '<radialGradient id="glow"><stop stop-color="#ffde86"/><stop offset="1" stop-color="#ffc765" stop-opacity="0"/></radialGradient>';
const star = (x,y,r) => `<path transform="translate(${x} ${y}) scale(${r})" fill="#fff0bb" d="M0-1Q.08-.08.78 0Q.08.08 0 1Q-.08.08-.78 0Q-.08-.08 0-1"/>`;
const lantern = `<g stroke="#663a2e" stroke-width="2"><circle cy="-16" r="5" fill="none"/>
 <path fill="#f1ac4c" d="M-10-9 0-17 10-9 8 9 12 14H-12L-8 9Z"/>
 <path fill="#fff7bf" d="M-9-8H9L7 9H-7Z"/><path d="M0-8V9" stroke="#ffb344"/></g>`;
const boat = `<g stroke-linejoin="round"><path d="M-40 4Q5 8 42 0L29 15H-26Z" fill="#351f38"/>
 <path d="M-38 4Q5 8 41 0M6 4V-63" fill="none" stroke="#faaf5b" stroke-width="3"/>
 <path d="M2-58Q-14-26-34-2L2 0Z" fill="#fff4be"/><path d="M2-58Q-9-22-13-2L2 0Z" fill="#ffc477"/>
 <path d="M10-48 35-5 10-2Z" fill="#f5aa65"/><path d="M6-64 26-61 6-55Z" fill="#ec6045"/>
 <path d="M-54 19H25M14 23H47M-33 25H-9" stroke="#ffc775" stroke-width="2"/></g>`;
const compass = `<circle r="29" fill="none" stroke="#ffdfa2" stroke-width="2"/>${repeat(4,i =>
  `<g transform="rotate(${i*90})"><path d="M0-40 9-9 0 0-9-9Z" fill="#ffe09b"/><path d="M0-40V0L-9-9Z" fill="#c67640"/></g>`)}
  <circle r="5" fill="#fffbe4"/>`;
const motifs = { lantern: `<g transform="scale(1.95)">${lantern}</g>`, boat: `<g transform="translate(0 17) scale(.83)">${boat}</g>`, compass };
function city() {
  return `<g transform="translate(607 128)">
  ${repeat(11,i=>{
    const y = 15 + Math.abs(5-i)*7 + (i%3)*5;
    return `<g transform="translate(${i*17} ${y})"><path d="M0 116V0H19V116" fill="#f6b671"/>
    <path d="M0 116V0H10V116" fill="#945277"/><path d="M-2 0Q9-25 21 0Z" fill="#ffd784"/>
    <path d="M4 6V12M15 5V11M4 19V25M15 18V24M4 31V37M15 30V36" stroke="#fff6bd" stroke-width="3"/></g>`;
  })}<path d="M61 52V-7H95V52" fill="#ffc675"/><path d="M56-7 78-24 100-7Z" fill="#fff4c1"/><path d="M67 0V32M78 0V32M89 0V32" stroke="#98567c" stroke-width="6"/><path d="M19 74 124 40V110H19Z" fill="#794678"/><path d="M19 74 124 40" stroke="#ffd978" stroke-width="5"/></g>`;
}

function landscape(p) {
  const [sky,mid,light,far,near,water] = p.palette;
  return `<defs>${gradient('sky',[sky,mid,light])}${gradient('lake',[water,near,'#101332'])}${glow}
    <linearGradient id="veil" x2=".12" y2="1"><stop stop-color="#36efcf" stop-opacity="0"/><stop offset=".7" stop-color="#55ffde" stop-opacity=".69"/><stop offset="1" stop-color="#8081e7" stop-opacity="0"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0H800V260H0Z"/>
  ${p.aurora ? '<path fill="url(#veil)" d="M-5-5H770Q526 164 356 99T-5 160Z"/><path fill="url(#veil)" d="M165-10H820V42Q698 36 596 120T165-10Z"/>' : ''}
  ${repeat(p.stars,i=>star((i*311+8)%800,(i*i*29+43)%156,i%7?1.7:6))}
  <circle cx="492" cy="151" r="116" fill="url(#glow)" opacity=".65"/>
  <circle cx="492" cy="151" r="42" fill="#fff4cb"/>
  <path d="M0 144 81 120 113 147 226 105 267 140 300 132 408 194 469 168 512 186 625 102 690 147 730 134 800 172V260H0Z" fill="${far}"/>
  <path d="M226 105 195 154 221 144 246 159 240 136 267 140ZM625 102 575 164 620 133 634 144 637 127 690 147Z" fill="${light}" opacity=".53"/>
  <path d="M0 174 95 156 200 208 321 165 470 235 610 184 672 195 800 141V258H0Z" fill="${near}" opacity=".65"/>
  ${p.city ? city():''}
  <path d="M0 165Q103 172 231 237L390 253H0M800 201Q742 182 695 216L493 252H800Z" fill="${near}"/>
  <path fill="url(#lake)" d="M0 248H800V450H0Z"/>
  ${repeat(42,i=>`<path d="M${(i*137)%800} ${252+(i*41)%140}h${12+(i*17)%69}" stroke="${light}" stroke-width="2" opacity=".28"/>`)}
  ${repeat(19,i=>`<path d="M${477-i*2+(i*17)%27} ${250+i*5}h${16+i*2}" stroke="#ffde92" opacity="${(19-i)/21}" stroke-width="3"/>`)}
  ${p.boat ? `<g transform="translate(619 285)">${boat}</g>`:''}
  <path d="M0 289 88 328 163 327 250 342 312 338 406 365 441 392 560 430 800 396V450H0Z" fill="${near}"/>
  <path d="M0 320 109 339 188 334 294 353 379 357 431 380 334 373 219 397 50 399Z" fill="${far}"/>
  <path d="M97 340 202 337 299 354 380 357 336 364 287 357 240 358Z" fill="${light}"/>
  <path fill="#0f142e" d="M0 344 103 367 189 357 256 380 322 370 407 386 442 425 563 402 633 407 800 327V450H0Z"/>
  ${repeat(16,i=>`<g transform="translate(${i<8?i*13:800-(i-8)*14} ${347+i%4*10}) scale(${1.45-(i%8)*.14})"><path d="M-14 0Q-13-86 0-131Q14-96 15 0L0 34Z" fill="#111936"/><path d="M0-131Q6-78 3-42L12-31Q9-102 0-131" fill="${near}"/></g>`)}
  ${repeat(25,i=>star(i*223%800,348+i*i%86,i%4?2:5))}`;
}

// Character has a fixed foot anchor at (0,0). Outfit and gear are independent.
function traveller(p) {
  const [shadow,cloth,edge] = p.cloak;
  return `<g transform="translate(285 355)">
  <ellipse cx="-7" rx="62" ry="7" fill="#17142b" opacity=".65"/>
  <path fill="#272036" d="M-31-87H36L27-15 44-6 42 0H8L3-66-12-15-6-1H-37Z"/>
  <path fill="#c0743f" d="M-33-35H-13V-29H-34ZM9-35H31V-29H9Z"/>
  <path fill="#ffd18c" d="M-15-170Q-36-187-16-211L22-207 29-192 36-184 30-181 29-169 15-166 15-148-12-151Z"/>
  <path fill="#392235" d="M-21-166Q-38-184-29-202L-35-208-20-209Q-19-224 5-221L24-226 22-219Q40-212 27-200L18-201 15-185Q7-193 7-176L-3-166Z"/>
  <path d="M-26-200Q-22-217-7-215L10-218 1-210 18-212Q0-197-26-200" fill="#7a4334"/>
  <path fill="#ffcb91" d="M28-153Q49-136 46-109L60-83Q59-69 47-75L26-117Z"/>
  <path d="M21-154Q48-148 49-113L34-103 21-122Z" fill="${edge}"/>
  <path fill="${shadow}" d="M-26-156Q-47-154-53-117T-124-48L-88-50-98-39Q-43-30 5-56L38-50Q27-98 31-151Z"/>
  <path fill="${cloth}" d="M-26-155Q-39-144-47-113T-111-48Q-63-54-37-68L-53-47Q7-63 23-128L25-151Z"/>
  <path d="M-95-43Q-49-37 3-62L35-55" stroke="${edge}" stroke-width="3" fill="none"/>
  <path d="M-28-163Q0-155 24-166L33-150Q-5-125-43-146Z" fill="${edge}"/>
  <path d="M-40-146Q-6-131 31-151Q-7-104-40-146" fill="${shadow}"/>
  ${p.pack?'<rect x="-40" y="-129" width="54" height="58" rx="12" fill="#633836"/><rect x="-42" y="-131" width="58" height="27" rx="10" fill="#ae643c"/><path d="M-13-117V-99" stroke="#ffd378" stroke-width="7"/>':''}
  ${p.compass?`<g transform="translate(-10 -99) scale(.56)">${compass}</g>`:''}
  ${p.lantern?`<g transform="translate(56 -57)"><circle r="42" fill="url(#glow)"/>${lantern}</g>`:''}
  </g>`;
}

function frame(p) {
  return `<circle cx="64" cy="64" r="59" stroke="${p.rim}" fill="none" stroke-width="5"/>
    ${p.compass?'<circle cx="64" cy="64" r="53" stroke="#ffd982" stroke-width="1.5" fill="none"/>':''}
    ${p.compass?repeat(12,i=>`<g transform="rotate(${i*30} 64 64)"><path fill="#ffd982" d="M59 7 64 16 69 7Z"/></g>`):''}
    ${p.lantern?star(64,8,8)+star(64,120,8):''}`;
}
function portrait(p) {
  const [shadow,cloth,edge] = p.cloak;
  return `<defs>${gradient('portrait',[p.palette[0],p.palette[2]])}
    <clipPath id="mask"><circle cx="64" cy="64" r="59"/></clipPath></defs>
    <g clip-path="url(#mask)">
    <path fill="url(#portrait)" d="M0 0H128V128H0Z"/>
    ${star(23,47,5)+star(102,33,4)}
    <path d="M8 128Q15 91 52 84L81 83Q110 91 120 128Z" fill="${shadow}"/>
    <path fill="${cloth}" d="M17 128Q19 97 52 88L67 128M78 128 94 92 115 128"/>
    <path d="M39 58V33H87Q96 84 73 87V97H51V83Q40 81 39 58" fill="#fac18a"/>
    <path d="M45 46Q42 73 67 87L50 86 33 61Z" fill="#d48055"/>
    <path d="M33 70Q20 47 32 35L25 32 41 24Q48 13 67 17L81 13 79 19Q105 22 95 42L89 55 82 36Q72 47 56 43L65 35Q54 41 42 42L39 64Z" fill="#392235"/>
    <path d="M32 37Q47 19 65 23L81 18 69 27 86 26 68 32 71 27 55 34 59 28Z" fill="#7c4739"/>
    <path d="M50 51 59 50M74 50 82 51M62 73Q67 77 73 72" stroke-linecap="round" stroke="#663932" stroke-width="2.5" fill="none"/>
    <path d="M56 57V61M78 57V61" stroke="#372034" stroke-linecap="round" stroke-width="5"/>
    <path d="M68 57 71 66H66" fill="none" stroke="#cd7250" stroke-width="2"/>
    <path d="M35 81Q64 97 91 80L100 93Q84 110 54 111L28 94Z" fill="${edge}"/>
    <path d="M32 92Q55 99 90 91L44 105Z" fill="${cloth}"/>
    ${p.compass?`<g transform="translate(77 101) scale(.28)">${compass}</g>`:''}
    </g>`;
}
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
