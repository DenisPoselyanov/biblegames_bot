// Run against Vite + lesson:sandbox only. See docs/phases/PHASE_4_6_PREMIUM_UI_UX.md.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const update = process.argv.includes('--update');
const directory = '.local/player-ui';
const browser = await chromium.launch({ channel: 'chrome' });
const failures = [];

// Chrome can round gradient colors differently between frames. Compare
// decoded pixels so compression and small channel differences don't fail CI.
async function matches(page, actual, expected) {
  if (actual.equals(expected)) return true;
  return page.evaluate(async (images) => {
    const [a, b] = await Promise.all(images.map(async (encoded) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + encoded;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height);
    }));
    if (a.width !== b.width || a.height !== b.height) return false;
    return a.data.every((value, index) => Math.abs(value - b.data[index]) <= 16);
  }, [actual.toString('base64'), expected.toString('base64')]);
}

async function capture(page, name) {
  await page.waitForFunction(() => {
    const view = document.querySelector('#app-shell-main > div');
    return view && getComputedStyle(view).opacity === '1' && view.querySelector('h1') &&
      !view.getAnimations({ subtree: true }).some((animation) => animation.playState === 'running');
  });
  await page.evaluate(() => document.fonts.ready);
  const issues = await page.evaluate(() => {
    const errors = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) errors.push('horizontal scroll');
    for (const button of document.querySelectorAll('nav button')) {
      if (button.offsetWidth < 44 || button.offsetHeight < 44) errors.push(button.innerText);
      if (button.scrollWidth > button.clientWidth + 1) errors.push('clipped ' + button.innerText);
    }
    return errors;
  });
  for (const issue of issues) failures.push(name + ': ' + issue);
  const screenshot = await page.screenshot({ fullPage: true });
  const expected = directory + '/' + name + '.png';
  if (update) {
    await writeFile(expected, screenshot);
  } else if (!(await matches(page, screenshot, await readFile(expected)))) {
    await writeFile(directory + '/' + name + '.actual.png', screenshot);
    failures.push(name + ': screenshot changed');
  }
}

async function check(width, light) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    reducedMotion: 'reduce',
    timezoneId: 'Europe/Kyiv',
  });
  const prefix = width + (light ? '-light-' : '-dark-');
  page.on('pageerror', (error) => failures.push(prefix + error.message));
  page.setDefaultTimeout(15000);
  // All sandbox contexts share guest. Keep Today in the new-player state
  // even when a previous pass opened a lesson.
  await page.route('**/learning/today*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    delete json.activeLesson;
    await route.fulfill({ response, json });
  });
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00Z'));
  await page.goto('http://localhost:5199/');
  const nav = page.getByRole('navigation', { name: 'Основна навігація' });
  await page.getByText('Обрати план', { exact: true }).waitFor();
  await nav.getByText('Я', { exact: true }).click();
  await page.getByText(light ? 'Світлий' : 'Темний').click();
  await page.getByText('Кольорова тема').waitFor();
  await page.waitForFunction((light) => {
    const color = getComputedStyle(document.documentElement).getPropertyValue('--bg-app').trim();
    return color.toLowerCase() === (light ? '#f7f5ff' : '#0a0918');
  }, light);
  await capture(page, prefix + 'profile');
  for (const [tab, ready, name] of [
    ['Грати', 'Почати гру', 'play'],
    ['Прогрес', 'Досягнення', 'progress'],
    ['Сьогодні', 'Обрати план', 'today'],
    ['Навчання', 'Йона: втеча і милосердя', 'learn'],
  ]) {
    await nav.getByText(tab, { exact: true }).click();
    await page.getByText(ready, { exact: true }).first().waitFor();
    await capture(page, prefix + name);
  }
  for (const [title, next, name] of [
    ['Йона: втеча і милосердя', 'Втеча і буря', 'plan'],
    ['Втеча і буря', 'Йона тікає від Бога', 'module'],
  ]) {
    await page.getByText(title, { exact: true }).click();
    await page.getByText(next, { exact: true }).waitFor();
    await capture(page, prefix + name);
  }
  await page.getByText('Йона тікає від Бога', { exact: true }).click();
  await nav.waitFor({ state: 'hidden' });
  await page.getByRole('navigation', { name: 'Розділи уроку' }).waitFor();
  await capture(page, prefix + 'lesson');
  await page.close();
}

try {
  await mkdir(directory, { recursive: true });
  for (const width of [320, 390]) {
    await check(width, false);
    await check(width, true);
  }
  assert.deepEqual(failures, []);
  console.log('32 player views checked');
} finally {
  await browser.close();
}
