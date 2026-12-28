/** The end of a lesson in any format: the win, then what to take along. */
import type { CSSProperties } from 'react';
import type { LessonDetail } from '../../../contracts/api/learning';
import { Icon } from '../../components/Icon';
import { useMotionCapabilities } from '../../components/motion';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { AppPage, Button, CelebrationLayer, cx } from '../../components/ui';
import { shareText } from '../../lib/telegram';
import { isGradedBlock, lessonResult } from '../learn/lessonSections';
import session from '../learn/LessonSession.module.css';
import styles from './LessonFinish.module.css';
import { verseOf } from './verseOf';

/** Where each spark flies: angle, distance, size. */
const SPARKS = Array.from({ length: 22 }, (_, i) => ({
  '--angle': `${(i * 360) / 22}deg`,
  '--reach': `${92 + ((i * 37) % 62)}px`,
  '--size': `${5 + (i % 3) * 2}px`,
}));

interface Props {
  lesson: LessonDetail;
  title: string;
  /** What was walked: «8» «зупинок». */
  count: number;
  countLabel: string;
  answers: LessonAnswers;
  /** False when the player comes back from the map: no second celebration. */
  celebrate: boolean;
  onDone: () => void;
  /** A way back into the lesson, when the format has one. */
  back?: { label: string; go: () => void };
}

export function LessonFinish({ lesson, title, count, countLabel, answers, celebrate, onDone, back }: Props) {
  const { effectiveIntensity, particlesAllowed } = useMotionCapabilities();
  const calm = effectiveIntensity === 'minimal';
  const result = lessonResult(lesson.blocks, answers);
  const tasks = lesson.blocks.filter(isGradedBlock).length;
  const text = (type: string) =>
    lesson.blocks.filter((b) => b.blockType === type).map((b) => ({ id: b.id, text: String(b.payload.text) }));
  const takeaways = text('summary');
  const next = text('next_step')[0];
  const verse = verseOf(lesson.blocks);

  return (
    <AppPage noBottomNav className={cx(session.page, session.reader)}>
      <div className={cx(session.readerScroll, styles.scroll, celebrate && !calm && styles.party)}>
        <div className={styles.emblem}>
          <CelebrationLayer active={celebrate} />
          <span className={styles.halo} aria-hidden="true" />
          <span className={styles.halo} aria-hidden="true" />
          {celebrate && particlesAllowed && (
            <span className={styles.sparks} aria-hidden="true">
              {SPARKS.map((spark) => (
                <i key={spark['--angle']} style={spark as CSSProperties} />
              ))}
            </span>
          )}
          <span className={styles.medal} aria-hidden="true">
            <Icon name="flag" size={44} strokeWidth={1.8} />
          </span>
        </div>

        <header className={styles.head}>
          <h1>{title}</h1>
          <p>{lesson.title}</p>
        </header>

        <dl className={styles.stats}>
          <div>
            <dt>{countLabel}</dt>
            <dd>{count}</dd>
          </div>
          {tasks > 0 && (
            <div>
              <dt>{result ? 'правильно' : 'завдань'}</dt>
              <dd>{result ? `${result.correct} з ${result.total}` : tasks}</dd>
            </div>
          )}
        </dl>

        {takeaways.length > 0 && (
          <section className={styles.takeaway}>
            <h2>Забери з собою</h2>
            {takeaways.map((t) => (
              <p key={t.id}>{t.text}</p>
            ))}
          </section>
        )}

        {verse && (
          <figure className={styles.verse}>
            <blockquote>{verse.text}</blockquote>
            <figcaption>{verse.reference} · {verse.translation}</figcaption>
            <Button variant="secondary" onClick={() => shareText(`«${verse.text}» — ${verse.reference}`)}>
              <Icon name="heart" size={16} />
              Поділитися віршем
            </Button>
          </figure>
        )}

        {next && (
          <p className={styles.next}>
            <Icon name="arrow-right" size={18} />
            <span>{next.text}</span>
          </p>
        )}
      </div>

      <div className={cx(session.readerAction, styles.actions)}>
        <Button fullWidth size="lg" onClick={onDone}>
          Готово
        </Button>
        {back && (
          <Button fullWidth variant="tertiary" onClick={back.go}>
            {back.label}
          </Button>
        )}
      </div>
    </AppPage>
  );
}
