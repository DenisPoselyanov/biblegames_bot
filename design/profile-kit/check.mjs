import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { presets } from './presets.mjs';

const output = process.argv[2];
assert(output, 'Pass a dedicated preview directory');
const build = () => execFileSync(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url)), output]);
const read = (name) => readFile(join(output, name), 'utf8');
const files = presets.flatMap(({ id }) =>
  ['cover', 'background', 'avatar', 'frame', 'badge'].map(type => id + '-' + type + '.svg'));

build();
const before = await Promise.all(files.map(read));
build();
assert.deepEqual(await Promise.all(files.map(read)), before);
const html = await read('index.html');
for (const [index, file] of files.entries()) {
  const source = before[index];
  assert.doesNotMatch(source, /NaN|undefined|<script|<image|href=|<foreignObject/i);
  const wide = /-(cover|background)\.svg$/.test(file);
  assert(source.includes(wide ? 'viewBox="0 0 800 450"' : 'viewBox="0 0 128 128"'), file);
  for (const [, id] of source.matchAll(/url\(#([\w-]+)\)/g)) {
    assert(source.includes('id="' + id + '"'), file + ': missing ' + id);
  }
  if (!file.endsWith('-background.svg')) assert(html.includes('src="' + file + '"'), file);
}
console.log(files.length + ' self-contained SVGs. Repeated builds match.');
