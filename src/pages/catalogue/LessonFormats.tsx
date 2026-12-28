/**
 * The two extra ways to walk the same lesson blocks (catalogue preview only):
 * «Читання» — one continuous page with a private note; «Подорож» — the lesson
 * as stops on a path, opened one at a time. «Оповідь» is the real player.
 */
import { useMemo, useState, type ReactNode } from 'react';
import type { LessonBlock, LessonDetail } from '../../../contracts/api/learning';
import { Icon } from '../../components/Icon';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import { resolveAssetSrc } from '../../components/learn/interactiveBlockUtils';
import { LessonBlockRenderer } from '../../components/learn/LessonBlockRenderer';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { AppPage, Button, cx, ProgressBar } from '../../components/ui';
import { isInteractiveBlock, isRequiredBlock } from '../learn/lessonSections';
import { JourneyMap } from './JourneyMap';
import { JourneyFinish } from './JourneyFinish';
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

export function Frame({ label, onClose, action, children }: {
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
  const image = lesson.blocks.find((b) => b.blockType === 'image');
  const cover = image && resolveAssetSrc(String(image.payload.src));
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [reached, setReached] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const finished = reached >= stops.length;
  const [fresh, setFresh] = useState<number | null>(null);
  const [summing, setSumming] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const stop = open === null ? null : stops[open];
  const waiting = stop?.blocks.some((b) => isRequiredBlock(b) && !answers[b.id]?.done) ?? false;

  function leaveStop() {
    if (open === null) return;
    const advanced = open + 1 > reached;
    setFresh(advanced ? open : null);
    if (advanced) setReached(open + 1);
    // The last stop leads straight to the finish.
    if (advanced && open + 1 === stops.length) setSumming(true);
    setOpen(null);
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      {stop ? (
        <Frame
          key={open}
          label={`Зупинка ${open! + 1} з ${stops.length}`}
          onClose={() => {
            setFresh(null);
            setOpen(null);
          }}
          action={
            <Button fullWidth size="lg" disabled={waiting} onClick={leaveStop}>
              {waiting ? 'Спершу виконай завдання' : open === stops.length - 1 && !finished ? 'Фінішувати' : 'На карту'}
            </Button>
          }
        >
          <ProgressBar value={(open! / stops.length) * 100} label={stop.chapter} />
          <div className={styles.article}>
            <Blocks blocks={stop.blocks} />
          </div>
        </Frame>
      ) : summing ? (
        <JourneyFinish
          lesson={lesson}
          stops={stops.length}
          answers={answers}
          celebrate={!celebrated}
          onDone={onExit}
          onMap={() => {
            setCelebrated(true);
            setFresh(null);
            setSumming(false);
          }}
        />
      ) : (
        <Frame
          label="Подорож"
          onClose={onExit}
          action={
            <Button fullWidth size="lg" onClick={finished ? () => setSumming(true) : () => setOpen(reached)}>
              {finished ? 'До підсумку' : reached === 0 ? 'Вирушити' : 'Далі в дорогу'}
            </Button>
          }
        >
          <JourneyMap title={lesson.title} cover={cover} stops={stops} reached={reached} fresh={fresh} onOpen={setOpen} />
        </Frame>
      )}
    </LessonAnswersProvider>
  );
}
