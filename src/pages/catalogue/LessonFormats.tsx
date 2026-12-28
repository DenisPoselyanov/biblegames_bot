/**
 * The two extra ways to walk the same lesson blocks (catalogue preview only):
 * «Читання» — one continuous page with a private note; «Подорож» — the lesson
 * as stops on a path, opened one at a time. «Оповідь» is the real player.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LessonBlock, LessonDetail } from '../../../contracts/api/learning';
import { Icon } from '../../components/Icon';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import { LessonBlockRenderer } from '../../components/learn/LessonBlockRenderer';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { AppPage, Button, cx } from '../../components/ui';
import { isInteractiveBlock, isRequiredBlock } from '../learn/lessonSections';
import { journeyStops } from './journeyStops';
import session from '../learn/LessonSession.module.css';
import styles from './LessonFormats.module.css';

const NOTE_KEY = 'bg.lessonCatalogue.note';

function Blocks({ blocks }: { blocks: LessonBlock[] }) {
  return blocks.map((block) =>
    isInteractiveBlock(block) ? (
      <section key={block.id} className={session.taskCard}>
        <LessonBlockRenderer block={block} richBlocks />
      </section>
    ) : (
      <LessonBlockRenderer key={block.id} block={block} richBlocks />
    ),
  );
}

function Frame({ label, onClose, action, children }: {
  label: string;
  onClose: () => void;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <AppPage noBottomNav className={cx(session.page, session.reader)}>
      <div className={styles.bar}>
        <button type="button" className={session.closeBtn} onClick={onClose} aria-label="Закрити урок">
          <Icon name="close" size={16} />
        </button>
        <p className={styles.barLabel}>{label}</p>
      </div>
      <div className={session.readerScroll}>{children}</div>
      <div className={session.readerAction}>{action}</div>
    </AppPage>
  );
}

export function ReadingFormat({ lesson, onExit }: { lesson: LessonDetail; onExit: () => void }) {
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [note, setNote] = useState(() => {
    try { return localStorage.getItem(NOTE_KEY) ?? ''; } catch { return ''; }
  });

  function write(value: string) {
    setNote(value);
    try { localStorage.setItem(NOTE_KEY, value); } catch { /* kept until the page closes */ }
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      <Frame label="Читання" onClose={onExit} action={<Button fullWidth size="lg" onClick={onExit}>Готово</Button>}>
        <article className={styles.article}>
          <h1 className={session.lessonTitle}>{lesson.title}</h1>
          <Blocks blocks={lesson.blocks} />
          <label className={styles.note}>
            <span>Моя нотатка</span>
            <textarea rows={4} value={note} onChange={(e) => write(e.target.value)} placeholder="Що хочеться запам’ятати?" />
            <small>Лишається тільки на цьому пристрої.</small>
          </label>
        </article>
      </Frame>
    </LessonAnswersProvider>
  );
}

export function JourneyFormat({ lesson, onExit }: { lesson: LessonDetail; onExit: () => void }) {
  const stops = useMemo(() => journeyStops(lesson.blocks), [lesson.blocks]);
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [reached, setReached] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const finished = reached >= stops.length;
  const stop = open === null ? null : stops[open];
  const waiting = stop?.blocks.some((b) => isRequiredBlock(b) && !answers[b.id]?.done) ?? false;

  // Back on the map, bring the next stop into view.
  const path = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (open === null && reached > 0) path.current?.children[reached]?.scrollIntoView({ block: 'center' });
  }, [open, reached]);

  function leaveStop() {
    if (open === null) return;
    setReached((r) => Math.max(r, open + 1));
    setOpen(null);
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      {stop ? (
        <Frame
          key={open}
          label={`Зупинка ${open! + 1} з ${stops.length}`}
          onClose={() => setOpen(null)}
          action={
            <Button fullWidth size="lg" disabled={waiting} onClick={leaveStop}>
              {waiting ? 'Спершу виконай завдання' : 'На карту'}
            </Button>
          }
        >
          <div className={styles.article}>
            <Blocks blocks={stop.blocks} />
          </div>
        </Frame>
      ) : (
        <Frame
          label="Подорож"
          onClose={onExit}
          action={
            <Button fullWidth size="lg" onClick={finished ? onExit : () => setOpen(reached)}>
              {finished ? 'Готово' : reached === 0 ? 'Вирушити' : 'Далі в дорогу'}
            </Button>
          }
        >
          <h1 className={session.lessonTitle}>{lesson.title}</h1>
          <p className={styles.progress} role="status">
            {finished ? 'Увесь шлях пройдено' : `Пройдено ${reached} з ${stops.length}`}
          </p>
          <ol ref={path} className={styles.path}>
            {stops.map((item, i) => {
              const done = i < reached;
              return (
                <li key={item.blocks[0].id} className={cx(done && styles.done, i === reached && styles.current)}>
                  <button type="button" disabled={i > reached} onClick={() => setOpen(i)}>
                    <span className={styles.mark} aria-hidden="true">
                      {done ? <Icon name="check" size={16} /> : i > reached ? <Icon name="lock" size={14} /> : i + 1}
                    </span>
                    <span className={styles.stopText}>
                      <span className={styles.stopTitle}>{item.title}</span>
                      {item.kind !== item.title && <span className={styles.stopKind}>{item.kind}</span>}
                    </span>
                    {done && <span className="sr-only">пройдено</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </Frame>
      )}
    </LessonAnswersProvider>
  );
}
