/**
 * `npm run check`: lint, types, tests and the build, side by side. Any step that
 * fails fails the check and its whole output is printed at the end.
 */
import { spawn } from 'node:child_process';

/** Each group runs alongside the others; inside a group, one step after another. */
const GROUPS = [
  ['lint:ws'],
  ['typecheck'],
  ['typecheck:server'],
  ['test'],
  // `build:app` is `build` without its `tsc -b`: `typecheck` above is that run.
  ['smoke-audit', 'build:app', 'check:bundle-size'],
];

const run = (step) =>
  new Promise((done) => {
    const started = Date.now();
    const chunks = [];
    const child = spawn(`npm run ${step}`, { shell: true, env: { ...process.env, FORCE_COLOR: '0' } });
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('close', (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${step} (${seconds} s)`);
      done({ step, ok: code === 0, output: Buffer.concat(chunks).toString() });
    });
  });

const started = Date.now();
const results = await Promise.all(
  GROUPS.map(async (steps) => {
    const finished = [];
    for (const step of steps) {
      finished.push(await run(step));
      if (!finished.at(-1).ok) break;
    }
    return finished;
  }),
);
const failed = results.flat().filter((result) => !result.ok);
for (const { step, output } of failed) console.log(`\n===== ${step} failed =====\n${output}`);
const bundle = results.flat().find((result) => result.step === 'check:bundle-size');
if (bundle?.ok) console.log(bundle.output.slice(bundle.output.indexOf('Entry JS')).trim());
const tests = results.flat().find((result) => result.step === 'test');
if (tests?.ok) console.log(tests.output.replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter((line) => /Test Files|Tests {2}/.test(line)).join('\n'));
console.log(`\ncheck ${failed.length ? 'FAILED' : 'passed'} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed.length ? 1 : 0);
