/**
 * Interactive lesson blocks — the "do something" half of a lesson (true/false,
 * ordering, fill-the-gap, matching, reveal cards, scenarios, character cards,
 * memory verse). Everything is client state: nothing is sent to the server, the
 * lesson session still advances only through "Далі". Answer state goes through
 * `useBlockState` so a lesson can restore it on resume and gate «Далі» on it
 * (Phase 4.5 WS5, F1/F2). Every control is a real
 * `<button>` (tap-to-place instead of drag-and-drop) so each block works with
 * a keyboard and a screen reader, and state is never shown by color alone.
 */
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { z } from 'zod';
import { Icon } from '../Icon';
import { AnswerFeedback } from '../ui/AnswerFeedback';
import { LessonActionSlot } from './lessonActionSlot';
import { AnswerOption } from '../ui/AnswerOption';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import {
  FILL_BLANK_MARKER,
  type characterCardPayload,
  type fillBlankPayload,
  type matchPairsPayload,
  type memoryVersePayload,
  type orderEventsPayload,
  type revealPayload,
  type scenarioPayload,
  type trueFalsePayload,
} from './lessonBlockPayloads';
import { DURATION } from '../../lib/motion';
import { useBlockState } from './lessonAnswersContext';
import { hiddenWordIndices, MEMORY_VERSE_ROUNDS, seededPermutation, seededShuffle } from './interactiveBlockUtils';
import styles from './InteractiveBlocks.module.css';

interface BlockProps<S extends z.ZodTypeAny> {
  blockId: string;
  payload: z.infer<S>;
  /** design-v2 lesson look (Phase 4.5 WS4, DESIGN_RULES §8.7–8.8). Unset = the pre-WS4 look. */
  rich?: boolean;
}

export function Kicker({ icon, children }: { icon: Parameters<typeof Icon>[0]['name']; children: string }) {
  return (
    <p className={styles.kicker}>
      <Icon name={icon} size={14} />
      <span>{children}</span>
    </p>
  );
}

/**
 * WS1 T4: the type label must not repeat the author's own prompt
 * («ПРАВДА ЧИ МІФ» над «Правда чи міф?»). In the rich look the kicker is
 * dropped when the prompt already starts with the same words.
 */
function kickerRepeats(kicker: string, prompt: string | undefined): boolean {
  if (!prompt) return false;
  const norm = (t: string) => t.toLocaleLowerCase('uk').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return norm(prompt).startsWith(norm(kicker));
}

function BlockKicker({
  icon,
  label,
  prompt,
  rich,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  prompt?: string;
  rich?: boolean;
}) {
  if (rich && kickerRepeats(label, prompt)) return null;
  return <Kicker icon={icon}>{label}</Kicker>;
}

/**
 * The lesson's answer feedback (design-v2): no box of its own — one hairline,
 * the verdict in a word and the explanation as ordinary reading text. Colour
 * lives only in the icon and the word, so the explanation stays easy to read.
 */
export function LessonVerdict({
  tone,
  title,
  children,
}: {
  tone: 'correct' | 'wrong';
  title: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep a fresh verdict clear of the sticky «Далі» bar. A restored answer is
  // already on screen at mount, where "nearest" is a no-op.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div
      ref={ref}
      className={cx(styles.lessonVerdict, tone === 'correct' ? styles.verdictCorrect : styles.verdictWrong)}
      role="status"
    >
      <p className={styles.lessonVerdictHead}>
        <Icon name={tone === 'correct' ? 'success' : 'error'} size={18} />
        <span>{title}</span>
      </p>
      {children}
    </div>
  );
}

// ── Правда чи міф ─────────────────────────────────────────────────────────

export function TrueFalseBlock({ blockId, payload, rich }: BlockProps<typeof trueFalsePayload>) {
  const [answers, setAnswers] = useBlockState<Record<number, boolean>>(blockId, {}, (state) => ({
    done: payload.statements.every((_, i) => state[i] !== undefined),
    correct: payload.statements.every((statement, i) => state[i] === statement.isTrue),
  }));

  return (
    <div className={styles.block}>
      <BlockKicker icon="zap" label="Правда чи міф" prompt={payload.prompt} rich={rich} />
      {payload.prompt && <p className={styles.prompt}>{payload.prompt}</p>}
      <ol className={styles.statements}>
        {payload.statements.map((statement, index) => {
          // The lesson opens the next statement once the previous one is judged.
          if (rich && index > 0 && answers[index - 1] === undefined) return null;
          const answer = answers[index];
          const answered = answer !== undefined;
          const correct = answered && answer === statement.isTrue;
          return (
            <li key={index} className={styles.statement}>
              <p className={styles.statementText}>{statement.text}</p>
              {!(rich && answered) && (
              <div className={styles.tfButtons} role="group" aria-label={`Правда чи міф: ${statement.text}`}>
                {([true, false] as const).map((value) => {
                  const chosen = answered && answer === value;
                  return (
                    <button
                      key={String(value)}
                      type="button"
                      className={cx(
                        styles.chip,
                        chosen && (correct ? styles.chipCorrect : styles.chipWrong),
                        answered && !chosen && value === statement.isTrue && styles.chipCorrect,
                      )}
                      disabled={answered}
                      aria-pressed={chosen}
                      onClick={() => setAnswers((prev) => ({ ...prev, [index]: value }))}
                    >
                      {value ? 'Правда' : 'Міф'}
                    </button>
                  );
                })}
              </div>
              )}
              {answered && (
                <div className={cx(styles.verdict, correct ? styles.verdictCorrect : styles.verdictWrong)} role="status">
                  <Icon name={correct ? 'success' : 'error'} size={16} />
                  <span>
                    <strong>{rich ? (correct ? 'Вірно.' : 'Не так.') : correct ? 'Так!' : 'Ні.'}</strong> Це{' '}
                    {statement.isTrue ? 'правда' : 'міф'}.
                    {statement.explanation && ` ${statement.explanation}`}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Розстав по порядку ────────────────────────────────────────────────────

export function OrderEventsBlock({ blockId, payload, rich }: BlockProps<typeof orderEventsPayload>) {
  const shuffled = useMemo(() => seededPermutation(payload.items.length, blockId), [payload.items.length, blockId]);
  /**
   * Fixed-size, indexed by slot position — a slot holds the authored index
   * placed there, or `null` when empty. Removing item from slot 1 must not
   * shift slot 2's item down into slot 1; a plain "filter it out" array would
   * do exactly that, so slots are addressed by position, not compacted.
   */
  const [order, setOrder] = useBlockState<{ placed: Array<number | null>; checked: boolean }>(
    blockId,
    () => ({ placed: Array(payload.items.length).fill(null), checked: false }),
    (state) => ({ done: state.checked, correct: state.placed.every((item, position) => item === position) }),
  );
  const { placed, checked } = order;

  const pool = shuffled.filter((i) => !placed.includes(i));
  const allPlaced = placed.every((item) => item !== null);
  const actionSlot = useContext(LessonActionSlot);
  const solved = checked && placed.every((item, position) => item === position);

  function place(item: number) {
    setOrder((prev) => {
      const next = [...prev.placed];
      const emptySlot = next.indexOf(null);
      if (emptySlot === -1) return prev;
      next[emptySlot] = item;
      return { ...prev, placed: next };
    });
  }

  /** Lesson rows: taking one back renumbers the ones picked after it. */
  function unpick(item: number) {
    setOrder((prev) => {
      const kept = prev.placed.filter((i) => i !== null && i !== item);
      return { ...prev, placed: prev.placed.map((_, i) => kept[i] ?? null) };
    });
  }

  const checkButton = (
    <Button fullWidth size="lg" disabled={!allPlaced} onClick={() => setOrder((prev) => ({ ...prev, checked: true }))}>
      Перевірити
    </Button>
  );

  function unplace(position: number) {
    setOrder((prev) => {
      const next = [...prev.placed];
      next[position] = null;
      return { ...prev, placed: next };
    });
  }

  return (
    <div className={styles.block}>
      <BlockKicker icon="trending-up" label="Розстав по порядку" prompt={payload.prompt} rich={rich} />
      <p className={styles.prompt}>{payload.prompt}</p>

      {rich && checked ? (
        <>
          <ol className={styles.orderResult} aria-label="Правильний порядок">
            {payload.items.map((text, item) => {
              const at = placed.indexOf(item);
              const right = at === item;
              return (
                <li key={item} className={cx(styles.orderResultRow, right && styles.orderResultRight)}>
                  <span className={styles.orderNum}>{item + 1}</span>
                  <span className={styles.chipLabel}>
                    {text}
                    {!right && <span className={styles.orderYours}>у тебе — {at + 1}-ша позиція</span>}
                  </span>
                  {right && <Icon name="check" size={16} aria-label="на своєму місці" />}
                </li>
              );
            })}
          </ol>
          <LessonVerdict
            tone={solved ? 'correct' : 'wrong'}
            title={
              solved
                ? 'Усе на своїх місцях'
                : `На місці ${placed.filter((item, position) => item === position).length} з ${payload.items.length}`
            }
          >
            {payload.explanation && <p className={styles.lessonVerdictText}>{payload.explanation}</p>}
          </LessonVerdict>
          {!solved && (
            <Button
              variant="tertiary"
              onClick={() => setOrder({ placed: Array(payload.items.length).fill(null), checked: false })}
            >
              Спробувати ще раз
            </Button>
          )}
        </>
      ) : rich ? (
        <>
          <p className={styles.hint}>Торкайся подій у тому порядку, в якому вони сталися</p>
          <ol className={styles.orderPick} aria-label="Події">
            {shuffled.map((item) => {
              const at = placed.indexOf(item);
              const picked = at >= 0;
              return (
                <li key={item}>
                  <button
                    type="button"
                    className={cx(styles.chip, styles.orderChip, picked && styles.chipActive)}
                    aria-pressed={picked}
                    onClick={() => (picked ? unpick(item) : place(item))}
                  >
                    <span className={cx(styles.orderNum, picked && styles.orderNumOn)}>{picked ? at + 1 : ''}</span>
                    <span className={styles.chipLabel}>{payload.items[item]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          {actionSlot ? createPortal(checkButton, actionSlot) : checkButton}
        </>
      ) : (
        <>
      <ol className={styles.orderSlots} aria-label="Твій порядок">
        {payload.items.map((_, position) => {
          const item = placed[position];
          if (item === null) {
            return (
              <li key={position} className={styles.orderSlotEmpty}>
                <span className={styles.orderNum}>{position + 1}</span>
              </li>
            );
          }
          const right = checked && item === position;
          const wrong = checked && item !== position;
          return (
            <li key={position}>
              <button
                type="button"
                className={cx(styles.chip, styles.orderChip, right && styles.chipCorrect, wrong && styles.chipWrong)}
                disabled={checked}
                onClick={() => unplace(position)}
                aria-label={checked ? undefined : `${payload.items[item]} — прибрати`}
              >
                <span className={styles.orderNum}>{position + 1}</span>
                <span className={styles.chipLabel}>{payload.items[item]}</span>
                {right && <Icon name="check" size={16} />}
                {wrong && <Icon name="x" size={16} />}
              </button>
            </li>
          );
        })}
      </ol>

      {pool.length > 0 && (
        <div className={styles.pool} aria-label="Події">
          {pool.map((item) => (
            <button key={item} type="button" className={styles.chip} onClick={() => place(item)}>
              {payload.items[item]}
            </button>
          ))}
        </div>
      )}

      {allPlaced && !checked && (
        <Button size="sm" onClick={() => setOrder((prev) => ({ ...prev, checked: true }))}>
          Перевірити
        </Button>
      )}

      {checked && (
        <>
          <AnswerFeedback
            correct={solved}
            explanation={
              solved
                ? payload.explanation
                : `Правильно так: ${payload.items.map((text, i) => `${i + 1}. ${text}`).join(' · ')}`
            }
          />
          {!solved && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOrder({ placed: Array(payload.items.length).fill(null), checked: false })}
            >
              Спробувати ще
            </Button>
          )}
        </>
      )}
        </>
      )}
    </div>
  );
}

// ── Допиши вірш ───────────────────────────────────────────────────────────

export function FillBlankBlock({ blockId, payload, rich }: BlockProps<typeof fillBlankPayload>) {
  const options = useMemo(
    () => seededShuffle([payload.answer, ...payload.distractors], blockId),
    [payload.answer, payload.distractors, blockId],
  );
  const [selected, setSelected] = useBlockState<string | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: state === payload.answer,
  }));
  const [before, after] = payload.text.split(FILL_BLANK_MARKER);
  const correct = selected === payload.answer;

  return (
    <div className={styles.block}>
      <Kicker icon="book-open">Допиши вірш</Kicker>
      <blockquote className={styles.verse}>
        <p className={styles.verseText}>
          {before}
          <span className={cx(styles.blank, selected && (correct ? styles.blankCorrect : styles.blankWrong))}>
            {selected ?? <span aria-label="пропуск">______</span>}
          </span>
          {after}
        </p>
        <footer className={styles.verseMeta}>
          <cite>{payload.reference}</cite>
          <span className={styles.translation}>{payload.translation}</span>
        </footer>
      </blockquote>
      <div className={styles.options}>
        {options.map((option, index) => {
          let visualState: 'idle' | 'correct' | 'wrong' = 'idle';
          if (selected !== null) {
            if (option === payload.answer) visualState = 'correct';
            else if (option === selected) visualState = 'wrong';
          }
          // After the answer only the choice and the right word stay on screen.
          if (rich && selected !== null && visualState === 'idle') return null;
          return (
            <AnswerOption
              key={option}
              // WS1 B2: no А/Б/В/Г badges in the rich look — the option is its text.
              index={rich ? undefined : index}
              visualState={visualState}
              disabled={selected !== null}
              onClick={() => setSelected(option)}
              className={rich ? styles.option : undefined}
            >
              {option}
            </AnswerOption>
          );
        })}
      </div>
      {selected !== null &&
        (rich ? (
          <LessonVerdict tone={correct ? 'correct' : 'wrong'} title={correct ? 'Вірно' : 'Не зовсім'}>
            {payload.explanation && <p className={styles.lessonVerdictText}>{payload.explanation}</p>}
          </LessonVerdict>
        ) : (
          <AnswerFeedback correct={correct} explanation={payload.explanation} />
        ))}
    </div>
  );
}

// ── Зістав ────────────────────────────────────────────────────────────────

export function MatchPairsBlock({ blockId, payload, rich }: BlockProps<typeof matchPairsPayload>) {
  const rightOrder = useMemo(() => seededPermutation(payload.pairs.length, blockId), [payload.pairs.length, blockId]);
  const [activeLeft, setActiveLeft] = useState<number | null>(null);
  // Saved as a plain array (JSON-serializable for F1); a Set for lookups.
  const [progress, setProgress] = useBlockState<{ matched: number[]; mistakes: number }>(
    blockId,
    { matched: [], mistakes: 0 },
    (state) => ({ done: state.matched.length === payload.pairs.length, correct: state.mistakes === 0 }),
  );
  const matched = useMemo(() => new Set(progress.matched), [progress.matched]);
  const { mistakes } = progress;
  const [wrongRight, setWrongRight] = useState<number | null>(null);
  const done = matched.size === payload.pairs.length;

  // WS1 M2 / MOTION_SYSTEM §10.5: in the lesson look a wrong pick shows its
  // danger state for motion.emphasis, then returns to normal — it must not sit
  // red on screen until the next tap. The legacy look keeps its old behaviour.
  useEffect(() => {
    if (!rich || wrongRight === null) return;
    const timer = window.setTimeout(() => setWrongRight(null), DURATION.emphasis * 1000);
    return () => window.clearTimeout(timer);
  }, [rich, wrongRight]);

  function pickRight(pairIndex: number) {
    if (activeLeft === null) return;
    if (pairIndex === activeLeft) {
      setProgress((prev) => ({ ...prev, matched: [...prev.matched, pairIndex] }));
      setActiveLeft(null);
      setWrongRight(null);
    } else {
      setWrongRight(pairIndex);
      setProgress((prev) => ({ ...prev, mistakes: prev.mistakes + 1 }));
    }
  }

  return (
    <div className={styles.block}>
      <BlockKicker icon="target" label="Зістав" prompt={payload.prompt} rich={rich} />
      <p className={styles.prompt}>{payload.prompt}</p>
      {!done && (
        <p className={styles.hint}>{activeLeft === null ? 'Обери пункт ліворуч' : 'Тепер обери пару праворуч'}</p>
      )}
      {/* The lesson moves a found pair out of the grid into one joined row. */}
      {rich && matched.size > 0 && (
        <ul className={styles.matchedPairs} aria-label="Зіставлені пари">
          {progress.matched.map((index) => (
            <li key={index}>
              <span>{payload.pairs[index].left}</span>
              <span>{payload.pairs[index].right}</span>
            </li>
          ))}
        </ul>
      )}
      {!(rich && done) && (
      <div className={styles.matchGrid}>
        <div className={styles.matchColumn}>
          {payload.pairs.map((pair, index) => rich && matched.has(index) ? null : (
            <button
              key={index}
              type="button"
              className={cx(
                styles.chip,
                styles.matchChip,
                matched.has(index) && styles.chipCorrect,
                activeLeft === index && styles.chipActive,
              )}
              disabled={matched.has(index)}
              aria-pressed={activeLeft === index}
              onClick={() => {
                setActiveLeft(index);
                setWrongRight(null);
              }}
            >
              <span className={styles.chipLabel}>{pair.left}</span>
              {matched.has(index) && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
        <div className={styles.matchColumn}>
          {rightOrder.map((pairIndex) => rich && matched.has(pairIndex) ? null : (
            <button
              key={pairIndex}
              type="button"
              className={cx(
                styles.chip,
                styles.matchChip,
                matched.has(pairIndex) && styles.chipCorrect,
                wrongRight === pairIndex && styles.chipWrong,
              )}
              disabled={matched.has(pairIndex) || activeLeft === null}
              onClick={() => pickRight(pairIndex)}
            >
              <span className={styles.chipLabel}>{payload.pairs[pairIndex].right}</span>
              {matched.has(pairIndex) && <Icon name="check" size={16} />}
              {wrongRight === pairIndex && <Icon name="x" size={16} />}
            </button>
          ))}
        </div>
      </div>
      )}
      {done &&
        (rich ? (
          <LessonVerdict tone="correct" title="Усі пари разом">
            {mistakes > 0 && <p className={styles.lessonVerdictText}>Хибних спроб по дорозі: {mistakes}.</p>}
          </LessonVerdict>
        ) : (
          // Every pair is matched by the end — the block is solved either way,
          // so it always closes on success and just reports the slips.
          <AnswerFeedback
            correct
            explanation={mistakes === 0 ? 'Усі пари зіставлено без жодної помилки.' : `Усі пари зіставлено. Помилок по дорозі: ${mistakes}.`}
          />
        ))}
    </div>
  );
}

// ── Чи знав ти? ───────────────────────────────────────────────────────────

export function RevealBlock({ blockId, payload }: BlockProps<typeof revealPayload>) {
  const [open, setOpen] = useBlockState(blockId, false, (state) => ({ done: state, correct: null }));
  return (
    <div className={styles.block}>
      <Kicker icon="sparkles">{payload.kicker ?? 'Чи знав ти?'}</Kicker>
      <button
        type="button"
        className={cx(styles.revealCard, open && styles.revealOpen)}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        disabled={open}
      >
        <span className={styles.revealFront}>{payload.front}</span>
        {!open && (
          <span className={styles.revealHint}>
            Торкнись, щоб відкрити <Icon name="chevron-down" size={14} />
          </span>
        )}
      </button>
      {open && (
        <p className={styles.revealBack} role="status">
          {payload.back}
        </p>
      )}
    </div>
  );
}

// ── Що б ти зробив? ───────────────────────────────────────────────────────

export function ScenarioBlock({ blockId, payload, rich }: BlockProps<typeof scenarioPayload>) {
  const [chosen, setChosen] = useBlockState<number | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: null,
  }));
  const choice = chosen !== null ? payload.choices[chosen] : null;
  return (
    <div className={styles.block}>
      <Kicker icon="users">Що б ти зробив?</Kicker>
      <p className={styles.situation}>{payload.situation}</p>
      <div className={styles.options}>
        {payload.choices.map((c, index) => (
          <AnswerOption
            key={index}
            index={rich ? undefined : index}
            visualState={chosen === index ? 'selected' : 'idle'}
            onClick={() => setChosen(index)}
            className={rich ? styles.option : undefined}
          >
            {c.text}
          </AnswerOption>
        ))}
      </div>
      {choice && (
        <div className={styles.response} role="status" key={chosen}>
          <p className={styles.responseText}>{choice.response}</p>
          {choice.reference && <p className={styles.responseRef}>{choice.reference}</p>}
          <p className={styles.hint}>Можеш обрати інший варіант, щоб побачити й інший погляд.</p>
        </div>
      )}
    </div>
  );
}

// ── Персонаж ──────────────────────────────────────────────────────────────

export function CharacterCardBlock({ payload }: BlockProps<typeof characterCardPayload>) {
  return (
    <section className={styles.character} aria-label={`Персонаж: ${payload.name}`}>
      <div className={styles.characterHead}>
        <span className={styles.avatar} aria-hidden="true">
          {payload.name.trim().charAt(0).toLocaleUpperCase('uk')}
        </span>
        <div>
          <p className={styles.characterName}>{payload.name}</p>
          <p className={styles.characterRole}>{payload.role}</p>
        </div>
      </div>
      <ul className={styles.facts}>
        {payload.facts.map((fact) => (
          <li key={fact}>
            <Icon name="star" size={14} />
            <span>{fact}</span>
          </li>
        ))}
      </ul>
      {(payload.quote || payload.reference) && (
        <blockquote className={styles.characterQuote}>
          {payload.quote && <p>«{payload.quote}»</p>}
          {payload.reference && <cite>{payload.reference}</cite>}
        </blockquote>
      )}
    </section>
  );
}

// ── Вивчи напам'ять ───────────────────────────────────────────────────────

export function MemoryVerseBlock({ blockId, payload }: BlockProps<typeof memoryVersePayload>) {
  const words = useMemo(() => payload.text.split(/\s+/).filter(Boolean), [payload.text]);
  const [round, setRound] = useState(0);
  const [peeked, setPeeked] = useState<Set<number>>(() => new Set());
  const hidden = useMemo(() => hiddenWordIndices(words, round, blockId), [words, round, blockId]);
  const lastRound = round === MEMORY_VERSE_ROUNDS - 1;

  function goTo(next: number) {
    setRound(next);
    setPeeked(new Set());
  }

  return (
    <div className={styles.block}>
      <Kicker icon="brain">Вивчи напам'ять</Kicker>
      <blockquote className={styles.verse}>
        <p className={styles.verseText} aria-live="polite">
          {words.map((word, index) => {
            const isHidden = hidden.has(index) && !peeked.has(index);
            return (
              <span key={index}>
                {isHidden ? (
                  <button
                    type="button"
                    className={styles.hiddenWord}
                    style={{ minWidth: `${Math.max(word.length, 2)}ch` }}
                    aria-label="Приховане слово — показати"
                    onClick={() => setPeeked((prev) => new Set(prev).add(index))}
                  />
                ) : (
                  word
                )}{' '}
              </span>
            );
          })}
        </p>
        <footer className={styles.verseMeta}>
          <cite>{payload.reference}</cite>
          <span className={styles.translation}>{payload.translation}</span>
        </footer>
      </blockquote>
      <p className={styles.hint}>
        {round === 0
          ? 'Прочитай вірш уголос, потім ховай слова крок за кроком.'
          : 'Промовляй вірш, підставляючи сховані слова. Торкнись слова, щоб підглянути.'}
      </p>
      <div className={styles.memoryControls}>
        <span className={styles.roundLabel}>
          Крок {round + 1}/{MEMORY_VERSE_ROUNDS}
        </span>
        {lastRound ? (
          <Button size="sm" variant="secondary" onClick={() => goTo(0)}>
            <Icon name="rotate-ccw" size={16} /> Спочатку
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => goTo(round + 1)}>
            Сховати більше
          </Button>
        )}
      </div>
    </div>
  );
}
