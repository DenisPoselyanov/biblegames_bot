// Competition awards: metal says the place, enamel says the nomination. Pure SVG, no DOM.
import { objects } from './objects.mjs';

const metals = {
  1: ['#fff6c9', '#ecb44c', '#8a4f1d'],
  2: ['#ffffff', '#b9c5de', '#56617f'],
  3: ['#ffdfc4', '#cd8053', '#6e341f'],
};
const enamels = {
  compass: ['#7670f4', '#171247'],
  scroll: ['#9a66f2', '#2b1258'],
  lamp: ['#27bca8', '#073640'],
  fire: ['#ee6f55', '#4b1129'],
  cairn: ['#4f9df0', '#0f245a'],
};
const cream = '#fff4d2', gold = '#f7c15c', shade = '#c57a32', ink = '#6b3a17';
const emblems = {
  // Open book: learning.
  scroll: `<path fill="${shade}" d="M-44-20Q-20-30 0-18Q20-30 44-20V30Q20 20 0 34Q-20 20-44 30Z"/>
    <path fill="${cream}" d="M-39-25Q-18-33 0-19V27Q-18 14-39 21Z"/><path fill="${gold}" d="M39-25Q18-33 0-19V27Q18 14 39 21Z"/>
    <path fill="none" stroke="${shade}" stroke-width="3.5" stroke-linecap="round" d="M-31-13Q-19-16-9-10M-31-1Q-19-4-9 2M-31 11Q-19 8-9 14M31-13Q19-16 9-10M31-1Q19-4 9 2M31 11Q19 8 9 14"/>
    <path fill="#e2574c" d="M9-24h10V6l-5-6-5 6Z"/>`,
  // Oil lamp with a tall flame: knowledge.
  lamp: `<path fill="none" stroke="${gold}" stroke-width="7" d="M-25 6C-48-6-48 30-24 24"/>
    <path fill="${gold}" d="M-30 6H18L43-4Q45 3 34 14Q20 34-6 34Q-28 32-30 6Z"/>
    <path fill="${cream}" d="M-30 6Q-6-8 18 6Q-6 16-30 6Z"/><path fill="${shade}" d="M-20 32H8L14 43H-26Z"/>
    <ellipse cx="-6" cy="6" rx="8" ry="3" fill="${ink}"/>
    <path fill="#ff9f43" d="M36-44C52-27 52-8 37-7C22-8 22-26 36-44Z"/><path fill="${cream}" d="M37-27C45-18 44-10 37-10C30-10 29-18 37-27Z"/>`,
  // Campfire: steadiness, a flame that is kept going.
  fire: `<path fill="#ff7a45" d="M2-46C8-24 32-18 32 6C32 24 17 32 0 32S-32 23-32 5C-32-9-23-18-15-24C-14-14-10-9-4-8C-10-25-7-36 2-46Z"/>
    <path fill="${gold}" d="M3-19C8-5 20-2 20 13C20 25 11 31 0 31S-20 25-20 13C-20 4-14-1-9-6C-7 2-3 5 1 5C-2-5 0-13 3-19Z"/>
    <path fill="${cream}" d="M1 5C10 14 11 30 0 30S-11 17 1 5Z"/>
    <g stroke="${ink}" stroke-width="12" stroke-linecap="round"><path d="M-32 28L32 43M32 28L-32 43"/></g>
    <g stroke="${shade}" stroke-width="7" stroke-linecap="round"><path d="M-32 28L32 43M32 28L-32 43"/></g>`,
  // Summit with a flag: rivalry won on the climb.
  cairn: `<path fill="#c9d8ff" d="M-48 38L-24 4 0 38Z"/><path fill="#6f86c4" d="M-24 4L0 38H-20Z"/>
    <path fill="#c9d8ff" d="M2 38L25 8 48 38Z"/><path fill="#6f86c4" d="M25 8L48 38H29Z"/>
    <path fill="#eef3ff" d="M-34 40L0-14 34 40Z"/><path fill="#8ea3d8" d="M0-14L34 40H6L12 22Z"/>
    <path fill="#fff" d="M0-14L13 7 6 4 1 11-5 4-13 7Z"/>
    <path stroke="${cream}" stroke-width="5" stroke-linecap="round" d="M0-14V-44"/>
    <path fill="#ff6b5c" d="M2-45Q15-51 24-43T42-41L35-33 42-25Q29-22 20-27T2-26Z"/>`,
};
const star = (x, y, r) => `<path transform="translate(${x} ${y})" d="M${Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .48 : r;
  return `${(d * Math.cos(a)).toFixed(1)} ${(d * Math.sin(a)).toFixed(1)}`;
}).join('L')}Z" fill="url(#s)" stroke="#5a2f10" stroke-width="3.5" stroke-linejoin="round"/>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const spark = (x, y, r, fill) =>
  `<path transform="translate(${x} ${y}) scale(${r})" fill="${fill}" d="M0-1Q.15-.15 1 0Q.15.15 0 1Q-.15.15-1 0Q-.15-.15 0-1Z"/>`;

function scallop(cx, cy, outer, inner, n) {
  const at = (r, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  };
  return `M${at(inner, 0)}` + repeat(n, i => `Q${at(outer + 4, i + .5)} ${at(inner, i + 1)}`) + 'Z';
}

const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box}">${body}</svg>`;

/** `series` (5 or 15) draws a shield badge; otherwise a weekly cup medal with ribbons. */
export function trophy(motif, { place = 1, series = 0, ribbon = true } = {}) {
  const [light, mid, dark] = metals[place] ?? metals[1];
  const [bright, deep] = enamels[motif] ?? enamels.compass;
  const cy = series ? 104 : 90;
  const tail = `<path fill="url(#e)" stroke="url(#m)" stroke-width="3" d="M66 130 40 192 62 184 74 199 102 142Z"/>`;
  const body = series
    ? `<path fill="url(#m)" d="M100 14 178 44V108Q176 166 100 198Q24 166 22 108V44Z"/>
       <path fill="${dark}" d="M100 27 167 53V108Q165 156 100 185Q35 156 33 108V53Z"/>
       <path fill="url(#m2)" d="M100 33 161 57V107Q159 151 100 178Q41 151 39 107V57Z"/>`
    : `<path fill="url(#m)" d="${scallop(100, cy, 84, 78, 24)}"/>
       <circle cx="100" cy="${cy}" r="71" fill="${dark}"/><circle cx="100" cy="${cy}" r="67" fill="url(#m2)"/>`;
  const stars = !series ? '' : series >= 15
    ? star(53, 37, 22) + star(147, 37, 22) + star(100, 28, 27)
    : star(70, 30, 25) + star(130, 30, 25);
  // Cups also carry the place as bars, so it does not depend on colour alone.
  const plaque = series
    ? `<rect x="66" y="166" width="68" height="36" rx="18" fill="url(#s)" stroke="#5a2f10" stroke-width="3.5"/>
       <text x="100" y="193" text-anchor="middle" font-family="system-ui,sans-serif" font-size="27" font-weight="900" fill="#3d1f08">${series}</text>`
    : `<rect x="72" y="150" width="56" height="28" rx="14" fill="url(#m)" stroke="${dark}" stroke-width="3"/>` +
    repeat(place, i => `<rect x="${97.5 + (i - (place - 1) / 2) * 11}" y="156" width="5" height="16" rx="2" fill="${dark}"/>`);
  return svg('200 204', `<defs>
    <linearGradient id="s" x2="0" y2="1"><stop stop-color="#fffbe4"/><stop offset=".55" stop-color="#ffd166"/><stop offset="1" stop-color="#e59a2f"/></linearGradient>
    <linearGradient id="m" x1=".15" y1="0" x2=".85" y2="1"><stop stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/>
      <stop offset=".72" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient>
    <linearGradient id="m2" x1=".8" y1="1" x2=".2" y2="0"><stop stop-color="${light}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <radialGradient id="e" cx=".5" cy=".32" r=".75"><stop stop-color="${bright}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
    ${ribbon && !series ? tail + `<g transform="translate(200 0) scale(-1 1)">${tail}</g>` : ''}
    <g${series ? ' transform="translate(16 36) scale(.84)"' : ''}>${body}
    <circle cx="100" cy="${cy}" r="59" fill="url(#e)" stroke="${dark}" stroke-width="2"/>
    <g fill="#fff" opacity=".09">${repeat(12, i => `<path transform="rotate(${i * 30} 100 ${cy})" d="M100 ${cy}l-7-58h14Z"/>`)}</g>
    <circle cx="100" cy="${cy}" r="52" fill="none" stroke="${light}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="1.5 5" stroke-linecap="round"/>
    <g transform="translate(100 ${cy}) scale(.94)">${emblems[motif] ?? objects.compass}</g>
    <path fill="#fff" opacity=".16" d="M47 ${cy - 8}C52 ${cy - 44} 78 ${cy - 57} 100 ${cy - 57}S148 ${cy - 44} 153 ${cy - 8}C128 ${cy - 30} 72 ${cy - 30} 47 ${cy - 8}Z"/></g>
    ${plaque}${stars}${place === 1 && !series ? spark(160, cy - 62, 12, '#fff') + spark(36, cy + 34, 7, '#fff') : ''}`);
}

/** Numbered coin for the top three places in the table. */
export function coin(place) {
  const [light, mid, dark] = metals[place] ?? metals[1];
  return svg('64 64', `<defs><linearGradient id="m" x2=".6" y2="1"><stop stop-color="${light}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="30" fill="url(#m)"/><circle cx="32" cy="32" r="23" fill="none" stroke="${dark}" stroke-opacity=".5" stroke-width="2"/>
    <text x="32" y="43" text-anchor="middle" font-family="system-ui,sans-serif" font-size="31" font-weight="800" fill="#2a1a10">${place}</text>`);
}
