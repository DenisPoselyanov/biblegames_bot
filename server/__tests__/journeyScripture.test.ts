import { expect, it, vi } from 'vitest';
import { getScripturePassage } from '../scriptureService';
import { fetchBollsChapter, fetchBollsVerses } from '../bollsClient';

vi.mock('../bollsClient', () => ({
  fetchBollsChapter: vi.fn(async () => [{ verse: 1, text: 'A' }, { verse: 2, text: 'B' }]),
  fetchBollsVerses: vi.fn(async () => [{ verse: 1, text: 'A' }]),
}));

it('distinguishes a whole chapter from an explicit first verse', async () => {
  const full = await getScripturePassage('Йона 2', 'UTT');
  expect(full.verses.map(row => row.verse)).toEqual([1, 2]);
  expect(fetchBollsChapter).toHaveBeenCalledWith('UTT', 32, 2);
  expect(fetchBollsVerses).not.toHaveBeenCalled();
  const single = await getScripturePassage('Йона 2:1', 'UTT');
  expect(single.verses.map(row => row.verse)).toEqual([1]);
  expect(fetchBollsVerses).toHaveBeenCalledWith('UTT', 32, 2, [1]);
});

it('joins a passage that crosses into the next chapter', async () => {
  const joined = await getScripturePassage('Марка 15:2–16:1', 'UTT');
  expect(joined.verses).toEqual([
    { verse: 2, text: 'B', chapter: 15 },
    { verse: 1, text: 'A', chapter: 16 },
  ]);
});
