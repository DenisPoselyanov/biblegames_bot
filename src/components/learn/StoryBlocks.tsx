/**
 * Variety inside a lesson: a dialogue quoted from Scripture, a scheme of
 * places, a timeline, two passages side by side and a choice with
 * consequences. Same rules as `InteractiveBlocks.tsx`: client state only, real
 * buttons, state never shown by colour alone.
 */
import { useState } from 'react';
import type { z } from 'zod';
import { AnswerOption } from '../ui/AnswerOption';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { ChatBubble } from './ChatBubble';
import { Kicker } from './InteractiveBlocks';
import { useBlockState } from './lessonAnswersContext';
import type {
  branchPayload,
  comparisonPayload,
  dialoguePayload,
  placesMapPayload,
  timelinePayload,
} from './lessonBlockPayloads';
import shared from './InteractiveBlocks.module.css';
import styles from './StoryBlocks.module.css';

type Props<S extends z.ZodTypeAny> = { payload: z.infer<S> };

export function DialogueBlock({ payload }: Props<typeof dialoguePayload>) {
  return (
    <div className={shared.block}>
      <Kicker icon="users">Голоси</Kicker>
      {payload.title && <p className={shared.prompt}>{payload.title}</p>}
      <ol className={styles.thread}>
        {payload.lines.map((line) => (
          <li key={`${line.reference}-${line.speaker}`}>
            <ChatBubble from={line.speaker} mine={line.speaker === payload.hero} note={`${line.reference} · ${payload.translation}`}>
              {line.text}
            </ChatBubble>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function PlacesMapBlock({ payload }: Props<typeof placesMapPayload>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const place = chosen === null ? null : payload.places[chosen];
  return (
    <div className={shared.block}>
      <Kicker icon="globe">Карта</Kicker>
      <p className={shared.prompt}>{payload.prompt}</p>
      <div className={styles.map}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {payload.routes.map((route) => {
            const a = payload.places[route.from];
            const b = payload.places[route.to];
            const lift = route.kind === 'told' ? -14 : 12;
            return (
              <path
                key={`${route.from}-${route.to}`}
                className={route.kind === 'told' ? styles.told : styles.taken}
                d={`M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + lift} ${b.x} ${b.y}`}
              />
            );
          })}
        </svg>
        {payload.places.map((p, i) => (
          <button
            key={p.name}
            type="button"
            className={cx(styles.place, chosen === i && styles.placeOn)}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            aria-pressed={chosen === i}
            onClick={() => setChosen(i)}
          >
            <span className={styles.pin} aria-hidden="true" />
            {p.name}
          </button>
        ))}
      </div>
      <ul className={styles.legend}>
        {payload.routes.map((route) => (
          <li key={route.label}>
            <span className={route.kind === 'told' ? styles.keyTold : styles.keyTaken} aria-hidden="true" />
            {route.label}: {payload.places[route.from].name} — {payload.places[route.to].name}
          </li>
        ))}
      </ul>
      <p className={styles.detail} role="status">
        {place ? (
          <>
            <strong>{place.name}.</strong> {place.note} {place.reference && <cite>{place.reference}</cite>}
          </>
        ) : (
          'Торкнися місця, щоб дізнатися про нього. Це схема, не карта в масштабі.'
        )}
      </p>
    </div>
  );
}

export function TimelineBlock({ payload }: Props<typeof timelinePayload>) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className={shared.block}>
      <Kicker icon="clock">Стрічка подій</Kicker>
      {payload.prompt && <p className={shared.prompt}>{payload.prompt}</p>}
      <ol className={styles.timeline}>
        {payload.events.map((event, i) => (
          <li key={event.title} className={cx(open === i && styles.eventOn)}>
            <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span className={styles.when}>{event.when}</span>
              <span className={styles.eventTitle}>{event.title}</span>
            </button>
            {open === i && <p>{event.detail}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Splits `text` so the words both passages share can be marked. */
function marked(text: string, words: string[]) {
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.split(new RegExp(`(${escaped.join('|')})`, 'i')).map((part, i) =>
    i % 2 === 1 ? <mark key={i}>{part}</mark> : part,
  );
}

export function ComparisonBlock({ payload }: Props<typeof comparisonPayload>) {
  const [shown, setShown] = useState(false);
  return (
    <div className={shared.block}>
      <Kicker icon="book">Два уривки</Kicker>
      <p className={shared.prompt}>{payload.prompt}</p>
      {payload.passages.map((p) => (
        <blockquote key={p.reference} className={cx(shared.verse, styles.passage)}>
          <p className={shared.verseText}>{shown ? marked(p.text, payload.shared) : p.text}</p>
          <footer className={shared.verseMeta}>
            <cite>{p.reference}</cite>
            <span className={shared.translation}>{p.translation}</span>
          </footer>
        </blockquote>
      ))}
      {shown ? (
        <p className={styles.detail} role="status">{payload.insight}</p>
      ) : (
        <Button variant="secondary" onClick={() => setShown(true)}>Показати спільні слова</Button>
      )}
    </div>
  );
}

export function BranchBlock({ blockId, payload }: Props<typeof branchPayload> & { blockId: string }) {
  const [path, setPath] = useBlockState<number[]>(blockId, [], (state) => ({
    done: state.length > 0 && (state.length > 1 || !payload.choices[state[0]].next),
    correct: null,
  }));
  const first = path.length > 0 ? payload.choices[path[0]] : null;
  const second = first?.next && path.length > 1 ? first.next.choices[path[1]] : null;

  return (
    <div className={shared.block}>
      <Kicker icon="users">Твій вибір</Kicker>
      <p className={shared.situation}>{payload.situation}</p>
      <div className={shared.options}>
        {payload.choices.map((c, i) => (
          <AnswerOption key={c.text} visualState={path[0] === i ? 'selected' : 'idle'} onClick={() => setPath([i])}>
            {c.text}
          </AnswerOption>
        ))}
      </div>
      {first && (
        <div className={shared.response} role="status" key={path[0]}>
          <p className={shared.responseText}>{first.outcome}</p>
          {first.reference && <p className={shared.responseRef}>{first.reference}</p>}
        </div>
      )}
      {first?.next && (
        <>
          <p className={shared.situation}>{first.next.question}</p>
          <div className={shared.options}>
            {first.next.choices.map((c, i) => (
              <AnswerOption key={c.text} visualState={path[1] === i ? 'selected' : 'idle'} onClick={() => setPath([path[0], i])}>
                {c.text}
              </AnswerOption>
            ))}
          </div>
        </>
      )}
      {second && (
        <div className={shared.response} role="status" key={path.join('-')}>
          <p className={shared.responseText}>{second.outcome}</p>
          {second.reference && <p className={shared.responseRef}>{second.reference}</p>}
        </div>
      )}
      {first && <p className={shared.hint}>Можеш обрати інакше й побачити інший шлях.</p>}
    </div>
  );
}
