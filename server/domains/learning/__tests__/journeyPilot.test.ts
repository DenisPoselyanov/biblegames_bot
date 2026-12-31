import { journeyMilestones } from '../../../services/learningService';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadJourneyPilot, seedJourneyPilot } from '../../../../scripts/dev/journeyPilot';
import { createInMemoryLearningRepositories } from '../inMemoryRepository';
import { parseBibleReference } from '../../../../src/lib/bibleReference';
import { scripturePayload } from '../../../../contracts/schemas/lessonBlocks';

describe('overview journey', () => {
  it('keeps the 180-step overview, 20 chapters and 66-book index aligned with the pilot', () => {
    const doc = readFileSync(new URL('../../../../docs/JOURNEY_180_DRAFT.md', import.meta.url), 'utf8');
    const [route, index] = doc.split('<a id="books"></a>');
    const steps = [...route.matchAll(/^\| (\d+) \| \*\*(.+?)\*\* \| ([^|]+) \|/gm)];
    expect(steps.map(m => Number(m[1]))).toEqual(Array.from({ length: 180 }, (_, i) => i + 1));
    expect(route.match(/<a id="part-\d+">/g)).toHaveLength(20);
    const books = [...index.matchAll(/^\| ([^|]+) \| ([\d, ]+) \|/gm)];
    expect(new Set(books.map(m => m[1])).size).toBe(66);
    const indexed = books.flatMap(m => m[2].split(',').map(Number));
    expect([...new Set(indexed)].sort((a, b) => a - b)).toEqual(steps.map(m => Number(m[1])));
    expect(loadJourneyPilot()[0].lesson.blocks.map(b => b.blockType)).toEqual([
      'image', 'text', 'scripture', 'order_events', 'map', 'match_pairs', 'question', 'summary', 'reflection', 'next_step',
    ]);
    const withMap = loadJourneyPilot().filter(r => r.lesson.blocks.some(b => b.blockType.startsWith('map')));
    expect(withMap.map(r => r.lesson.lessonId)).toEqual([
      'lesson_journey-jonah-call', 'lesson_journey-jonah-city', 'lesson_journey-luke-lost',
    ]);
    for (const [i, {lesson}] of loadJourneyPilot().entries()) {
      expect(lesson.title).toBe(steps[i][2]);
      const passage = scripturePayload.parse(lesson.blocks.find(b => b.blockType === 'scripture')?.payload);
      expect(passage.reference).toBe(steps[i][3]);
      expect(passage.isParaphrase).toBe(true);
      expect(passage.reading?.academy).toBeDefined();
      expect(parseBibleReference(passage.reference)?.bookId).toBe(i < 5 ? 32 : 42);
      if (i === 1) expect(passage.reading?.references).toEqual({ UTT: 'Йона 1:7–16', HOM: 'Йона 1:7–16' });
    }
  });

  it('previews milestones only for complete books and the intended cycle', () => {
    const plan = 'journey-second-chance';
    const modules = new Map<string, number>();
    expect(journeyMilestones(plan, 0, modules)).toEqual([]);
    expect(journeyMilestones(plan, 1, modules)).toEqual(['first-step']);
    modules.set('journey-luke-15', 3);
    expect(journeyMilestones(plan, 5, modules)).toEqual(['first-step']);
    modules.set('journey-jonah', 5);
    expect(journeyMilestones(plan, 8, modules)).toEqual(['first-step', 'jonah', 'second-chance']);
    expect(journeyMilestones('other', 8, modules)).toEqual([]);
    modules.delete('journey-luke-15');
    expect(journeyMilestones(plan, 5, modules)).toEqual(['first-step', 'jonah']);
  });

  it('builds two ordered modules with one stable goal per lesson in the sandbox', async () => {
    const repos = createInMemoryLearningRepositories();
    await seedJourneyPilot(repos);
    const modules = await repos.modules.listByPlan('journey-second-chance');
    expect(modules.map(m => m.title)).toEqual(['Йона', 'Луки 15']);
    const groups = await Promise.all(modules.map(m => repos.lessons.listByModule(m.id)));
    expect(groups.map(g => g.length)).toEqual([5, 3]);
    expect(groups.flat().map(l => l.id)).toEqual(loadJourneyPilot().map(r => r.lesson.lessonId));
    expect(new Set(groups.flat().map(l => l.objectiveId)).size).toBe(8);
  });
});
