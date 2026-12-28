/** «Ще місця»: урок дня, ігри з віршами та повторення — все на цьому пристрої. */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import { AppPage, Button, PageHeader, SectionHeader } from '../../components/ui';
import { StoriesFormat } from '../catalogue/StoriesFormat';
import { isGradedBlock } from '../learn/lessonSections';
import { GAMES, lessonOf, todaysDay } from './content';
import { dayKey, dueItems, loadDays, loadItems, markDay, remember, reschedule, streak } from './review';
import styles from './Places.module.css';

/** Tasks in one round of «Повторення». */
const ROUND = 3;

function Row({ icon, title, meta, done, onClick }: {
  icon: IconName;
  title: string;
  meta: string;
  done?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={styles.row} onClick={onClick}>
      <span className={styles.icon}><Icon name={icon} size={20} /></span>
      <span className={styles.main}>
        <strong>{title}</strong>
        <small>{meta}</small>
      </span>
      <Icon name={done ? 'check' : 'chevron-right'} size={18} />
    </button>
  );
}

function Review({ early, onExit }: { early: boolean; onExit: () => void }) {
  // Taken once: answering must not reshuffle the round being played.
  const [lesson] = useState(() => {
    const items = loadItems();
    const round = early ? [...items].sort((a, b) => a.due - b.due) : dueItems(items);
    return lessonOf(
      'Згадай пройдене',
      round.slice(0, ROUND).map((i, position) => ({
        id: i.id,
        position,
        blockType: i.blockType,
        schemaVersion: 1,
        payload: i.payload,
      })),
    );
  });
  return (
    <StoriesFormat
      lesson={lesson}
      onExit={onExit}
      label="Згадай пройдене"
      finishTitle="Згадано!"
      record={(blocks, answers) => {
        for (const block of blocks.filter(isGradedBlock)) {
          const correct = answers[block.id]?.correct;
          if (typeof correct === 'boolean') reschedule(block.id, correct);
        }
      }}
    />
  );
}

export function Places() {
  const [params, setParams] = useSearchParams();
  const play = params.get('play');
  const open = (value: string) => setParams({ play: value });
  const close = () => setParams({}, { replace: true });

  const day = todaysDay();
  if (play === 'daily') {
    return (
      <StoriesFormat
        lesson={lessonOf(day.title, day.blocks)}
        onExit={close}
        label="Урок дня"
        finishTitle="Урок дня пройдено"
        record={(blocks, answers) => {
          remember(blocks, answers);
          markDay();
        }}
      />
    );
  }
  const game = GAMES.find((g) => g.key === play);
  if (game) {
    return (
      <StoriesFormat
        lesson={lessonOf(game.title, [...game.blocks])}
        onExit={close}
        label={game.title}
        finishTitle="Гру пройдено!"
      />
    );
  }
  const items = loadItems();
  if ((play === 'review' || play === 'review-early') && items.length > 0) {
    return <Review early={play === 'review-early'} onExit={close} />;
  }

  const days = loadDays();
  const row = streak(days);
  const doneToday = days.includes(dayKey());
  const due = dueItems(items).length;

  return (
    <AppPage className={styles.page}>
      <PageHeader title="Щодня" description="Кілька хвилин: вірш, гра й те, що варто згадати." />

      <Row
        icon="sun"
        title={`Урок дня: ${day.title}`}
        meta={`${doneToday ? 'Сьогодні пройдено' : 'Ще не пройдено'}${row > 0 ? ` · днів поспіль: ${row}` : ''}`}
        done={doneToday}
        onClick={() => open('daily')}
      />

      <section className={styles.group}>
        <SectionHeader title="Ігри з віршами" />
        {GAMES.map((g) => (
          <Row key={g.key} icon={g.icon} title={g.title} meta={g.about} onClick={() => open(g.key)} />
        ))}
      </section>

      <section className={styles.group}>
        <SectionHeader title="Згадай пройдене" />
        {due > 0 ? (
          <Row icon="refresh" title="Час повторити" meta={`Завдань чекає: ${due}`} onClick={() => open('review')} />
        ) : (
          <div className={styles.empty}>
            <p>
              {items.length === 0
                ? 'Тут з’являться завдання з пройдених уроків: спочатку ті, де була помилка.'
                : 'На сьогодні все повторено. Завдання повернуться пізніше.'}
            </p>
            {items.length > 0 && (
              <Button variant="secondary" onClick={() => open('review-early')}>Повторити зараз</Button>
            )}
          </div>
        )}
      </section>
    </AppPage>
  );
}
