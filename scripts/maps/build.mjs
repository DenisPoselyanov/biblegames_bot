/**
 * npm run maps:build — builds the Bible map sheets (docs/BIBLE_MAPS.md §4.2).
 * Runs on a developer machine. Raw data is cached in .local/maps/ (not in git),
 * the result in src/assets/maps/ is committed. Same input → same files.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromUrl } from 'geotiff';
import mapshaper from 'mapshaper';
import sharp from 'sharp';
import { frameFor, project, sheetHeight, unproject } from '../../src/lib/maps/projection.ts';
import { SHEETS } from '../../src/lib/maps/sheets.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const raw = path.join(root, '.local/maps');
const out = path.join(root, 'src/assets/maps');
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

const NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson';
const DEM = 'https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com';

/** Terrain colours of docs/BIBLE_MAPS.md §4.4. */
const THEMES = {
  light: { low: '#EFE6D2', high: '#CDB994', shadow: '#6B5A7E', shade: 0.75, light: 0.3 },
  dark: { low: '#2B2745', high: '#544A70', shadow: '#0F0C22', shade: 0.85, light: 0.12 },
};

/**
 * Per sheet: which DEM overview to read (0 = 1200 px, 1 = 600, 2 = 300), the size
 * it is averaged down to, hill exaggeration, smoothing, colour range in metres
 * and how much of the coastline to keep.
 */
const SETTINGS = {
  world: { level: 2, tile: 75, exaggeration: 16, smooth: 1, lowAt: 0, highAt: 2400, simplify: 3200, minIsland: '60km2', rivers: 6, quality: 80 },
  'near-east': { level: 2, tile: 75, exaggeration: 12, smooth: 1, lowAt: 0, highAt: 2600, simplify: 1600, minIsland: '20km2', rivers: 7, quality: 78 },
  aegean: { level: 2, tile: 75, exaggeration: 12, smooth: 1, lowAt: 0, highAt: 2400, simplify: 1200, minIsland: '20km2', rivers: 6, quality: 76 },
  exodus: { level: 2, tile: 300, exaggeration: 5, smooth: 1, lowAt: -100, highAt: 2300, simplify: 500, minIsland: '2km2', rivers: 6, quality: 74 },
  israel: { level: 1, tile: 600, exaggeration: 2.6, smooth: 1, lowAt: -100, highAt: 1400, simplify: 180, minIsland: '0.2km2', rivers: 12, quality: 72 },
  galilee: { level: 0, tile: 1200, exaggeration: 1.8, smooth: 1, lowAt: -220, highAt: 1100, simplify: 40, minIsland: '0.05km2', rivers: 12, quality: 70 },
};

// ── Elevation ───────────────────────────────────────────────────────────────

const tileName = (lat, lon) =>
  `Copernicus_DSM_COG_30_${lat >= 0 ? 'N' : 'S'}${String(Math.abs(lat)).padStart(2, '0')}_00_` +
  `${lon >= 0 ? 'E' : 'W'}${String(Math.abs(lon)).padStart(3, '0')}_00_DEM`;

async function fetchTile(lat, lon, level, size) {
  const cache = path.join(raw, 'dem', `${size}`, `${tileName(lat, lon)}.bin`);
  if (existsSync(cache)) {
    const bytes = await readFile(cache);
    return bytes.length ? new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2) : null;
  }
  const url = `${DEM}/${tileName(lat, lon)}/${tileName(lat, lon)}.tif`;
  let data = null;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const head = await fetch(url, { method: 'HEAD' });
      // No tile means open sea.
      if (head.status === 404) break;
      if (!head.ok) throw new Error(`HTTP ${head.status}`);
      const tiff = await fromUrl(url);
      const image = await tiff.getImage(level);
      const [values] = await image.readRasters();
      data = downsample(values, image.getWidth(), image.getHeight(), size);
      break;
    } catch (error) {
      if (attempt === 5) throw new Error(`${url}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  await mkdir(path.dirname(cache), { recursive: true });
  await writeFile(cache, data ? new Uint8Array(data.buffer) : new Uint8Array());
  return data;
}

/** Box average down (or nearest up) to size × size whole metres. */
function downsample(values, width, height, size) {
  const result = new Int16Array(size * size);
  for (let y = 0; y < size; y += 1) {
    const y0 = Math.floor((y * height) / size);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / size));
    for (let x = 0; x < size; x += 1) {
      const x0 = Math.floor((x * width) / size);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / size));
      let sum = 0;
      for (let j = y0; j < y1; j += 1) for (let i = x0; i < x1; i += 1) sum += values[j * width + i];
      result[y * size + x] = Math.round(sum / ((y1 - y0) * (x1 - x0)));
    }
  }
  return result;
}

async function loadElevation(sheet) {
  const { level, tile } = SETTINGS[sheet.id];
  const wanted = [];
  for (let lat = Math.floor(sheet.south); lat < Math.ceil(sheet.north); lat += 1) {
    for (let lon = Math.floor(sheet.west); lon < Math.ceil(sheet.east); lon += 1) wanted.push([lat, lon]);
  }
  const tiles = new Map();
  let next = 0;
  await Promise.all(
    Array.from({ length: 24 }, async () => {
      while (next < wanted.length) {
        const [lat, lon] = wanted[next++];
        tiles.set(`${lat},${lon}`, await fetchTile(lat, lon, level, tile));
        if (tiles.size % 200 === 0) console.log(`  ${sheet.id}: ${tiles.size}/${wanted.length} tiles`);
      }
    }),
  );
  const pixel = (column, row) => {
    // Global pixel grid: column grows east, row grows south from the pole.
    const lon = Math.floor(column / tile);
    const lat = -Math.floor(row / tile) - 1;
    const data = tiles.get(`${lat},${lon}`);
    if (!data) return 0;
    return data[(row - -(lat + 1) * tile) * tile + (column - lon * tile)];
  };
  return ([lon, lat]) => {
    const x = lon * tile - 0.5;
    const y = -lat * tile - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    return (
      (pixel(i, j) * (1 - fx) + pixel(i + 1, j) * fx) * (1 - fy) +
      (pixel(i, j + 1) * (1 - fx) + pixel(i + 1, j + 1) * fx) * fy
    );
  };
}

// ── Relief pictures ─────────────────────────────────────────────────────────

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a + (b - a) * t;

function blur(grid, width, height, radius) {
  for (let pass = 0; pass < radius; pass += 1) {
    const source = Float32Array.from(grid);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const i = y * width + x;
        grid[i] =
          (source[i] * 4 + (source[i - 1] + source[i + 1] + source[i - width] + source[i + width]) * 2 +
            source[i - width - 1] + source[i - width + 1] + source[i + width - 1] + source[i + width + 1]) / 16;
      }
    }
  }
}

async function buildRelief(sheet, elevationAt) {
  const { exaggeration, smooth, lowAt, highAt, quality } = SETTINGS[sheet.id];
  const width = sheet.width;
  const height = sheetHeight(sheet);
  const grid = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) grid[y * width + x] = elevationAt(unproject(sheet, [x + 0.5, y + 0.5]));
  }
  blur(grid, width, height, smooth);

  // Light from the north-west, 45° high, plus a second soft one so valleys keep detail.
  const lamp = (azimuth, altitude) => {
    const a = (azimuth * Math.PI) / 180;
    const h = (altitude * Math.PI) / 180;
    return [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
  };
  const main = lamp(315, 45);
  const fill = lamp(45, 60);
  const flat = main[2] * 0.8 + fill[2] * 0.2;
  const shading = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const lat = unproject(sheet, [0, y + 0.5])[1];
    const metres = ((sheet.east - sheet.west) / width) * 111320 * Math.cos((lat * Math.PI) / 180);
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const dx = (grid[y * width + Math.min(x + 1, width - 1)] - grid[y * width + Math.max(x - 1, 0)]) / (2 * metres);
      const dy = (grid[Math.max(y - 1, 0) * width + x] - grid[Math.min(y + 1, height - 1) * width + x]) / (2 * metres);
      const nx = -dx * exaggeration;
      const ny = -dy * exaggeration;
      const length = Math.hypot(nx, ny, 1);
      const dot = (l) => Math.max(0, (nx * l[0] + ny * l[1] + l[2]) / length);
      shading[i] = dot(main) * 0.8 + dot(fill) * 0.2 - flat;
    }
  }

  for (const [theme, colours] of Object.entries(THEMES)) {
    const low = rgb(colours.low);
    const high = rgb(colours.high);
    const shadow = rgb(colours.shadow);
    const pixels = Buffer.alloc(width * height * 3);
    for (let i = 0; i < grid.length; i += 1) {
      const t = Math.min(1, Math.max(0, (grid[i] - lowAt) / (highAt - lowAt))) ** 0.8;
      const s = shading[i];
      const darken = s < 0 ? Math.min(1, -s / flat) * colours.shade : 0;
      const lighten = s > 0 ? Math.min(1, s / (1 - flat)) * colours.light : 0;
      for (let c = 0; c < 3; c += 1) {
        const base = mix(low[c], high[c], t);
        pixels[i * 3 + c] = Math.round(mix(mix(base, shadow[c], darken), 255, lighten));
      }
    }
    await sharp(pixels, { raw: { width, height, channels: 3 } })
      .webp({ quality, effort: 6, smartSubsample: true })
      .toFile(path.join(out, `relief-${sheet.id}-${theme}.webp`));
  }
}

// ── Vector layer ────────────────────────────────────────────────────────────

async function naturalEarth(name) {
  const file = path.join(raw, 'ne', `${name}.geojson`);
  if (!existsSync(file)) {
    const response = await fetch(`${NATURAL_EARTH}/${name}.geojson`);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  return (await readJson(file)).features.filter((feature) => feature.geometry);
}

async function shape(features, sheet, commands) {
  const collection = { type: 'FeatureCollection', features };
  const bbox = [sheet.west - 0.2, sheet.south - 0.2, sheet.east + 0.2, sheet.north + 0.2].join(',');
  const result = await mapshaper.applyCommands(`-i in.json -clip bbox=${bbox} ${commands} -o out.json format=geojson`, {
    'in.json': JSON.stringify(collection),
  });
  const parsed = JSON.parse(result['out.json']);
  return parsed.features ? parsed.features.map((f) => f.geometry) : (parsed.geometries ?? []);
}

/** Rings or lines → compact SVG path in sheet pixels (one decimal, relative steps). */
function toPath(sheet, lines, close) {
  const number = (tenths) => String(tenths / 10).replace(/^(-?)0\./, '$1.');
  let d = '';
  for (const line of lines) {
    let [px, py] = [0, 0];
    const steps = [];
    for (const [index, lonlat] of line.entries()) {
      const [x, y] = project(sheet, lonlat).map((v) => Math.round(v * 10));
      if (index === 0) d += `M${number(x)} ${number(y)}`;
      else if (x !== px || y !== py) steps.push(`${number(x - px)} ${number(y - py)}`);
      [px, py] = [x, y];
    }
    if (!steps.length) continue;
    d += `l${steps.join(' ')}${close ? 'z' : ''}`.replace(/ -/g, '-');
  }
  return d;
}

const ringsOf = (geometries) =>
  geometries.flatMap((g) => (!g ? [] : g.type === 'Polygon' ? g.coordinates : g.coordinates.flat()));
const linesOf = (geometries) =>
  geometries.flatMap((g) => (!g ? [] : g.type === 'LineString' ? [g.coordinates] : g.coordinates));

/** Marching squares over a box of the elevation grid: the shore of the water that holds `seed`. */
function contour(elevationAt, { box: [west, south, east, north], seed, below }, step = 0.002) {
  const columns = Math.round((east - west) / step) + 1;
  const rows = Math.round((north - south) / step) + 1;
  const at = (i, j) => [west + i * step, north - j * step];
  const wet = new Uint8Array(columns * rows);
  const queue = [[Math.round((seed[0] - west) / step), Math.round((north - seed[1]) / step)]];
  while (queue.length) {
    const [i, j] = queue.pop();
    if (i < 1 || j < 1 || i >= columns - 1 || j >= rows - 1 || wet[j * columns + i]) continue;
    if (elevationAt(at(i, j)) > below) continue;
    wet[j * columns + i] = 1;
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  // Each cell edge between a wet and a dry sample, keyed by its start, then chained.
  const edges = new Map();
  const add = (a, b) => edges.set(`${a}`, [a, b]);
  for (let j = 1; j < rows - 1; j += 1) {
    for (let i = 1; i < columns - 1; i += 1) {
      if (!wet[j * columns + i]) continue;
      if (!wet[(j - 1) * columns + i]) add([i, j], [i + 1, j]);
      if (!wet[j * columns + i + 1]) add([i + 1, j], [i + 1, j + 1]);
      if (!wet[(j + 1) * columns + i]) add([i + 1, j + 1], [i, j + 1]);
      if (!wet[j * columns + i - 1]) add([i, j + 1], [i, j]);
    }
  }
  let longest = [];
  while (edges.size) {
    const ring = [];
    let [key] = edges.keys();
    while (edges.has(key)) {
      const [a, b] = edges.get(key);
      edges.delete(key);
      ring.push(a);
      key = `${b}`;
    }
    if (ring.length > longest.length) longest = ring;
  }
  const ring = longest.map(([i, j]) => at(i - 0.5, j - 0.5));
  return [...ring, ring[0]];
}

/**
 * The bed of a river where Natural Earth is too coarse for a close sheet: from
 * point to point along the valley floor, paying dearly for every metre uphill.
 */
function valley(elevationAt, { through }, step = 0.0015) {
  const moves = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const line = [];
  for (let leg = 1; leg < through.length; leg += 1) {
    const [from, to] = [through[leg - 1], through[leg]];
    const west = Math.min(from[0], to[0]) - 0.04;
    const south = Math.min(from[1], to[1]) - 0.04;
    const columns = Math.round((Math.max(from[0], to[0]) + 0.04 - west) / step) + 1;
    const rows = Math.round((Math.max(from[1], to[1]) + 0.04 - south) / step) + 1;
    const cell = ([x, y]) => Math.round((y - south) / step) * columns + Math.round((x - west) / step);
    const at = (i) => [west + (i % columns) * step, south + Math.floor(i / columns) * step];
    const height = Float32Array.from({ length: columns * rows }, (_, i) => elevationAt(at(i)));
    const floor = height.reduce((low, h) => Math.min(low, h), Infinity);
    const cost = new Float64Array(columns * rows).fill(Infinity);
    const back = new Int32Array(columns * rows).fill(-1);
    const [start, goal] = [cell(from), cell(to)];
    cost[start] = 0;
    // A small binary heap of [cost, cell].
    const heap = [[0, start]];
    const push = (item) => {
      let i = heap.push(item) - 1;
      for (let p = (i - 1) >> 1; i > 0 && heap[p][0] > item[0]; i = p, p = (i - 1) >> 1) heap[i] = heap[p];
      heap[i] = item;
    };
    const pop = () => {
      const top = heap[0];
      const item = heap.pop();
      if (heap.length) {
        let i = 0;
        for (let c = 1; c < heap.length; i = c, c = c * 2 + 1) {
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c += 1;
          if (heap[c][0] >= item[0]) break;
          heap[i] = heap[c];
        }
        heap[i] = item;
      }
      return top;
    };
    while (heap.length) {
      const [paid, i] = pop();
      if (i === goal) break;
      if (paid > cost[i]) continue;
      for (const [dx, dy] of moves) {
        const x = (i % columns) + dx;
        const y = Math.floor(i / columns) + dy;
        if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
        const j = y * columns + x;
        const next = paid + Math.hypot(dx, dy) * (1 + (height[j] - floor) / 25 + Math.max(0, height[j] - height[i]) * 4);
        if (next < cost[j]) {
          cost[j] = next;
          back[j] = i;
          push([next, j]);
        }
      }
    }
    const part = [];
    for (let i = goal; i >= 0; i = back[i]) part.unshift(at(i));
    line.push(...part.slice(line.length ? 1 : 0));
  }
  return line;
}

/** Evens out the steps of a traced line; the ends stay (a ring's ends are one point). */
function soften(points, passes) {
  const ring = points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1];
  let line = points;
  for (let pass = 0; pass < passes; pass += 1) {
    const last = line.length - 1;
    line = line.map((point, i) => {
      if (!ring && (i === 0 || i === last)) return point;
      const before = line[i === 0 ? last - 1 : i - 1];
      const after = line[i === last ? 1 : i + 1];
      return [0, 1].map((k) => (before[k] + point[k] * 2 + after[k]) / 4);
    });
  }
  return line;
}

function oval({ center: [lon, lat], widthKm, heightKm }) {
  const ring = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return [
      lon + (Math.cos(angle) * widthKm) / 2 / (111.32 * Math.cos((lat * Math.PI) / 180)),
      lat + (Math.sin(angle) * heightKm) / 2 / 110.57,
    ];
  });
  return [...ring, ring[0]];
}

const polygon = (ring) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } });

/** Highlight id → what Natural Earth calls the river along its course. */
const NAMED_RIVERS = {
  tigris: ['Tigris', 'Dicle'],
  euphrates: ['Euphrates', 'Firat', 'Al Furat'],
  jordan: ['Jordan'],
  nile: ['Nile'],
};

async function buildVector(sheet, corrections, shores, beds) {
  const settings = SETTINGS[sheet.id];
  // A correction may name the sheets it is for; without the list it serves them all.
  const here = (item) => !item.sheets || item.sheets.includes(sheet.id);
  const names = [...corrections.drop.names, ...[...shores, ...beds].filter(here).flatMap((item) => item.replaces ?? [])];
  const dropped = (feature) =>
    corrections.drop.featureClasses.includes(feature.properties.featurecla) || names.includes(feature.properties.name);

  const land = [...(await naturalEarth('ne_10m_land')), ...(await naturalEarth('ne_10m_minor_islands'))];
  const lakes = (await naturalEarth('ne_10m_lakes')).filter((f) => !dropped(f));
  // Lake centre lines stay: where a reservoir is dropped, they are the river again.
  const rivers = (await naturalEarth('ne_10m_rivers_lake_centerlines')).filter(
    (f) => !dropped(f) && f.properties.scalerank <= settings.rivers,
  );

  const simplify = `-simplify dp interval=${settings.simplify} keep-shapes`;
  const landRings = ringsOf(await shape(land, sheet, `${simplify} -filter-islands min-area=${settings.minIsland}`));
  const lakeRings = ringsOf(await shape([...lakes, ...shores.filter(here).map((item) => polygon(item.smooth ? soften(item.ring, item.smooth) : item.ring))], sheet, simplify));
  // A bed with `named` is a river of its own: drawn only by the views that ask for it.
  const traced = beds.filter((item) => here(item) && !item.named).map((item) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: item.line } }));
  const riverLines = linesOf(await shape([...rivers, ...traced], sheet, simplify));

  const approximate = [];
  for (const { box: [west, south, east, north] } of corrections.approximateCoasts) {
    const inside = ([x, y]) => x >= west && x <= east && y >= south && y <= north;
    // The clipped ring also runs along the sheet edge; that is not a coast.
    const edge = ([x, y]) => x <= sheet.west || x >= sheet.east || y <= sheet.south || y >= sheet.north;
    for (const ring of landRings) {
      let run = [];
      for (const point of ring) {
        if (inside(point) && !edge(point)) run.push(point);
        else {
          if (run.length > 1) approximate.push(run);
          run = [];
        }
      }
      if (run.length > 1) approximate.push(run);
    }
  }

  // Rivers a lesson step may light up, each as a path of its own.
  const named = {};
  for (const [id, names] of Object.entries(NAMED_RIVERS)) {
    const course = linesOf(await shape(rivers.filter((f) => names.includes(f.properties.name)), sheet, simplify));
    if (course.length) named[id] = toPath(sheet, course, false);
  }

  for (const item of beds.filter((bed) => here(bed) && bed.named)) {
    const line = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: item.line } };
    named[item.named] = toPath(sheet, linesOf(await shape([line], sheet, simplify)), false);
  }

  const vector = {
    width: sheet.width,
    height: sheetHeight(sheet),
    land: toPath(sheet, landRings, true),
    lakes: toPath(sheet, lakeRings, true),
    rivers: toPath(sheet, riverLines, false),
    approximateCoast: toPath(sheet, approximate, false),
    named,
  };
  await writeFile(path.join(out, `vector-${sheet.id}.json`), `${JSON.stringify(vector)}\n`);
}

// ── Realm blobs ─────────────────────────────────────────────────────────────

/** How soft an edge looks: the blur as a share of the frame the land is seen in. */
const REALM_SOFTNESS = 1 / 35;

/** Rounds the corners of an outline given by a few points (Chaikin). */
function rounded(points, passes) {
  let ring = points;
  for (let pass = 0; pass < passes; pass += 1) {
    ring = ring.flatMap((a, i) => {
      const next = ring[(i + 1) % ring.length];
      return [0.25, 0.75].map((t) => [mix(a[0], next[0], t), mix(a[1], next[1], t)]);
    });
  }
  return ring;
}

/** A blurred white shape on a transparent picture, at most 256 px; the app tints it. */
async function buildRealm({ id, sheet: sheetId, area }, frameWidths) {
  const sheet = SHEETS[sheetId];
  const points = rounded(area.map((lonlat) => project(sheet, lonlat)), 3);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.3;
  const box = {
    x: Math.round(Math.min(...xs) - pad),
    y: Math.round(Math.min(...ys) - pad),
    width: Math.round(Math.max(...xs) - Math.min(...xs) + pad * 2),
    height: Math.round(Math.max(...ys) - Math.min(...ys) + pad * 2),
  };
  const scale = 192 / Math.max(box.width, box.height);
  const size = { width: Math.round(box.width * scale), height: Math.round(box.height * scale) };
  const shapePoints = points.map(([x, y]) => `${((x - box.x) * scale).toFixed(1)},${((y - box.y) * scale).toFixed(1)}`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}"><polygon points="${shapePoints.join(' ')}" fill="#fff"/></svg>`;
  const alpha = await sharp(Buffer.from(svg)).extractChannel('alpha').blur(Math.min(10, Math.max(3.5, frameWidths[sheet.id] * REALM_SOFTNESS * scale))).raw().toBuffer();
  await sharp({ create: { ...size, channels: 3, background: '#fff' } })
    .joinChannel(alpha, { raw: { ...size, channels: 1 } })
    .webp({ quality: 70, alphaQuality: 60, effort: 6 })
    .toFile(path.join(out, `realm-${id}.webp`));
  return [id, { sheet: sheetId, ...box }];
}

// ── Run ─────────────────────────────────────────────────────────────────────

await mkdir(out, { recursive: true });
const corrections = await readJson(path.join(root, 'scripts/maps/ancient-corrections.json'));
const elevations = {};
for (const sheet of Object.values(SHEETS)) {
  console.log(`${sheet.id}: elevation`);
  elevations[sheet.id] = await loadElevation(sheet);
  console.log(`${sheet.id}: relief`);
  await buildRelief(sheet, elevations[sheet.id]);
}

// Shores and river beds that Natural Earth does not have or draws too coarsely.
const beds = corrections.riverBeds.map((item) => ({ ...item, line: soften(valley(elevations[item.sheet], item), 8) }));
// The finer sheet's heights serve all sheets.
const shores = [
  ...corrections.contours.map((item) => ({ ...item, ring: contour(elevations[item.sheet], item, item.step) })),
  ...corrections.lakes.map((item) => ({ ...item, ring: oval(item) })),
];
for (const sheet of Object.values(SHEETS)) {
  console.log(`${sheet.id}: vector`);
  await buildVector(sheet, corrections, shores, beds);
}

const periods = await readJson(path.join(root, 'data/maps/periods.json'));
const realms = Object.values(periods).flatMap((period) => period.realms);
const boxes = [];
// The usual width of a frame on each sheet, in its pixels: the median of its views.
const views = Object.values(await readJson(path.join(root, 'data/maps/views.json')));
const frameWidths = Object.fromEntries(
  Object.values(SHEETS).map((sheet) => {
    const widths = views.filter((v) => v.sheet === sheet.id).map((v) => frameFor(sheet, v.box, v.aspect).width);
    return [sheet.id, widths.sort((a, b) => a - b)[Math.floor(widths.length / 2)] ?? sheet.width];
  }),
);
for (const realm of realms) boxes.push(await buildRealm(realm, frameWidths));
await writeFile(path.join(out, 'realms.json'), `${JSON.stringify(Object.fromEntries(boxes), null, 2)}\n`);
console.log('done');
