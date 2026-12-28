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
  const stars = series
    ? repeat(series >= 15 ? 3 : 2, i => spark(100 + (i - (series >= 15 ? 1 : .5)) * 30, 22, 13, light))
    : '';
  // Cups also carry the place as bars, so it does not depend on colour alone.
  const plaque = series ? '' : `<rect x="72" y="150" width="56" height="28" rx="14" fill="url(#m)" stroke="${dark}" stroke-width="3"/>` +
    repeat(place, i => `<rect x="${97.5 + (i - (place - 1) / 2) * 11}" y="156" width="5" height="16" rx="2" fill="${dark}"/>`);
  return svg('200 204', `<defs>
    <linearGradient id="m" x1=".15" y1="0" x2=".85" y2="1"><stop stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/>
      <stop offset=".72" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient>
    <linearGradient id="m2" x1=".8" y1="1" x2=".2" y2="0"><stop stop-color="${light}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <radialGradient id="e" cx=".5" cy=".32" r=".75"><stop stop-color="${bright}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
    ${ribbon && !series ? tail + `<g transform="translate(200 0) scale(-1 1)">${tail}</g>` : ''}
    ${body}
    <circle cx="100" cy="${cy}" r="59" fill="url(#e)" stroke="${dark}" stroke-width="2"/>
    <g fill="#fff" opacity=".09">${repeat(12, i => `<path transform="rotate(${i * 30} 100 ${cy})" d="M100 ${cy}l-7-58h14Z"/>`)}</g>
    <circle cx="100" cy="${cy}" r="52" fill="none" stroke="${light}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="1.5 5" stroke-linecap="round"/>
    <g transform="translate(100 ${cy}) scale(.94)">${objects[motif]}</g>
    <path fill="#fff" opacity=".16" d="M47 ${cy - 8}C52 ${cy - 44} 78 ${cy - 57} 100 ${cy - 57}S148 ${cy - 44} 153 ${cy - 8}C128 ${cy - 30} 72 ${cy - 30} 47 ${cy - 8}Z"/>
    ${plaque}${stars}${place === 1 ? spark(160, cy - 62, 12, '#fff') + spark(36, cy + 34, 7, '#fff') : ''}`);
}

/** Numbered coin for the top three places in the table. */
export function coin(place) {
  const [light, mid, dark] = metals[place] ?? metals[1];
  return svg('64 64', `<defs><linearGradient id="m" x2=".6" y2="1"><stop stop-color="${light}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="30" fill="url(#m)"/><circle cx="32" cy="32" r="23" fill="none" stroke="${dark}" stroke-opacity=".5" stroke-width="2"/>
    <text x="32" y="43" text-anchor="middle" font-family="system-ui,sans-serif" font-size="31" font-weight="800" fill="#2a1a10">${place}</text>`);
}
