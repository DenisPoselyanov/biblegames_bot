import { titleForLevel } from '../../../contracts/schemas/journeyTitle';
/**
 * Phase 4.5 WS5 — the design-v2 lesson flow, variant C «Розділи» (owner
 * decision 2026-12-04). The lesson is read section by section
 * (`lessonSections.ts`); a fixed stepper shows where the reader is and lets
 * them revisit finished sections. «Далі» stays locked until every task in the
 * section is answered (F2), answers survive leaving the lesson (F1,
 * `lessonAnswersStore.ts`), and the lesson ends on a summary screen with the
 * result and the next lesson (F3) instead of a dialog.
 *
 * The server contract is unchanged: each section advance sends the section's
 * last block as the checkpoint, the last section calls `complete`.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LessonDetail, LessonSessionView, LessonSummary } from '../../../contracts/api/learning';
import { choices } from '../../../design/profile-kit/catalog.mjs';
import { Icon } from '../../components/Icon';
import { useMotionCapabilities } from '../../components/motion/MotionProvider';
import { LessonBlockRenderer } from '../../components/learn/LessonBlockRenderer';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import { LessonActionSlot } from '../../components/learn/lessonActionSlot';
import {
  clearLessonAnswers,
  loadLessonAnswers,
  saveLessonAnswers,
  type LessonAnswers,
} from '../../components/learn/lessonAnswersStore';
import { AppPage, Button, CelebrationLayer, ProgressRing } from '../../components/ui';
import { cx } from '../../components/ui/cx';
import { useEventOnce } from '../../hooks/useEventOnce';
import { isFeatureEnabled } from '../../lib/flags';
import { trackEvent } from '../../lib/telemetry';
import {
  useCompleteLessonSession,
  useModuleDetail,
  usePlanDetail,
  usePlanProgress,
  useProgressLessonSession,
} from '../../queries/useLearning';
import {
  isInteractiveBlock,
  isRequiredBlock,
  lessonResult,
  resumeSectionIndex,
  splitLessonSections,
  splitTaskSteps,
  unansweredBlocks,
  type LessonSection,
} from './lessonSections';
import styles from './LessonSession.module.css';

function byPosition<T extends { position: number }>(a: T, b: T): number {
  return a.position - b.position;
}

/** Next lesson in the module, else the first lesson of the plan's next module. Fetched only once `enabled`. */
function useNextLesson(lesson: LessonDetail, enabled: boolean): LessonSummary | null {
  const moduleQuery = useModuleDetail(enabled ? lesson.moduleId : undefined);
  const moduleLessons = useMemo(() => [...(moduleQuery.data?.lessons ?? [])].sort(byPosition), [moduleQuery.data]);
  const at = moduleLessons.findIndex((l) => l.id === lesson.id);
  const inModule = at >= 0 ? moduleLessons.slice(at + 1)
    .find(item => !moduleQuery.data?.completedLessonIds?.includes(item.id)) : null;

  const needPlan = enabled && moduleQuery.isSuccess && !inModule;
  const planQuery = usePlanDetail(needPlan ? lesson.planId : undefined);
  const modules = useMemo(() => [...(planQuery.data?.modules ?? [])].sort(byPosition), [planQuery.data]);
  const moduleAt = modules.findIndex((m) => m.id === lesson.moduleId);
  const nextModule = moduleAt >= 0 ? modules[moduleAt + 1] : undefined;
  const nextModuleQuery = useModuleDetail(needPlan ? nextModule?.id : undefined);

  if (inModule) return inModule;
  return [...(nextModuleQuery.data?.lessons ?? [])].sort(byPosition)
    .find(item => !nextModuleQuery.data?.completedLessonIds?.includes(item.id)) ?? null;
}

function textOf(lesson: LessonDetail, blockType: string, field: 'text' | 'prompt'): string | null {
  const block = lesson.blocks.find((b) => b.blockType === blockType);
  const value = block?.payload[field];
  return typeof value === 'string' && value.trim() ? value : null;
}

function stepDone(blocks: LessonSection['blocks'], answers: LessonAnswers): boolean {
  return blocks.every((b) => !isRequiredBlock(b) || answers[b.id]?.done);
}

/** Where a resumed «Перевір себе» opens: the first task still waiting, else the first. */
function firstOpenStep(section: LessonSection | undefined, answers: LessonAnswers): number {
  if (section?.kind !== 'practice') return 0;
  return Math.max(0, splitTaskSteps(section.blocks).findIndex((s) => !stepDone(s, answers)));
}

interface Props {
  lesson: LessonDetail;
  session: LessonSessionView;
  userId: string;
  /** Index of the last block the reader has reached — for the abandon analytics event. */
  onPositionChange: (blockIndex: number) => void;
  onCompleted: () => void;
  /** Catalogue preview: nothing is saved or sent; closing and finishing call `onExit`. */
  local?: { onExit: () => void };
}

export function LessonSectionsReader({ lesson, session, userId, onPositionChange, onCompleted, local }: Props) {
  const navigate = useNavigate();
  // §10.5: reduced/minimal motion — no smooth scrolling, no CSS entrances.
  const calm = useMotionCapabilities().effectiveIntensity === 'minimal';
  const sections = useMemo(() => splitLessonSections(lesson.blocks), [lesson.blocks]);
  const [reached, setReached] = useState(() => resumeSectionIndex(sections, session.checkpointBlockId));
  const [viewing, setViewing] = useState(reached);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState<LessonAnswers>(() => (local ? {} : loadLessonAnswers(session.id)));
  const [showHint, setShowHint] = useState(false);

  const progress = useProgressLessonSession(session.id);
  const complete = useCompleteLessonSession(session.id, userId);
  const celebrate = useEventOnce(complete.isSuccess ? `lesson-complete:${session.id}` : null);
  const journey = lesson.planId === 'journey-second-chance' && isFeatureEnabled('journeyProfile') && isFeatureEnabled('profileSettingsV2');
  const nextLesson = useNextLesson(lesson, finished);
  const plan = usePlanProgress(finished && journey ? lesson.planId : undefined);

  const moduleHref = `/learn/plans/${lesson.planId}/modules/${lesson.moduleId}`;
  const section = sections[viewing];
  const isLastSection = viewing === sections.length - 1;
  // «Перевір себе» is read one task at a time; other sections scroll as a page.
  const steps = useMemo(
    () => (section?.kind === 'practice' ? splitTaskSteps(section.blocks) : null),
    [section],
  );
  const [taskAt, setTaskAt] = useState(() => firstOpenStep(sections[reached], answers));
  const step = steps ? Math.min(taskAt, steps.length - 1) : 0;
  const shown = steps ? steps[step] : (section?.blocks ?? []);
  const waiting = section ? unansweredBlocks({ ...section, blocks: shown }, answers) : [];
  const locked = viewing === reached && waiting.length > 0;
  const moreSteps = !!steps && step < steps.length - 1;
  // An unchecked order or verse task puts «Перевірити» where «Далі» sits.
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const taskHasAction = !!steps && waiting.some((b) => b.blockType === 'order_events' || b.blockType === 'verse_builder');

  function openSection(index: number) {
    setShowHint(false);
    setTaskAt(firstOpenStep(sections[index], answers));
    setViewing(index);
  }

  // F1: persist on every answer; stops once the lesson is completed and cleared.
  useEffect(() => {
    if (!finished && !local) saveLessonAnswers(session.id, answers);
  }, [answers, finished, local, session.id]);

  useEffect(() => {
    const reachedSection = sections[reached];
    if (!reachedSection) return;
    const last = reachedSection.blocks[reachedSection.blocks.length - 1];
    onPositionChange(lesson.blocks.findIndex((b) => b.id === last.id));
  }, [reached, sections, lesson.blocks, onPositionChange]);

  // A new section starts at its top: an instant jump, then the section fades
  // in (`.sectionEnter`) — scrolling a long page back up would read as motion
  // for its own sake.
  const firstRender = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // The finished screen scrolls as a page; the reader scrolls inside itself.
    window.scrollTo({ top: 0 });
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [viewing, step, finished]);

  function showFirstWaiting() {
    setShowHint(true);
    const first = waiting[0];
    if (!first) return;
    const el = document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(first.id)}"]`);
    el?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    el?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true });
  }

  function advance() {
    if (!section) return;
    if (locked) {
      showFirstWaiting();
      return;
    }
    setShowHint(false);
    if (moreSteps) {
      setTaskAt(step + 1);
      return;
    }
    if (viewing < reached) {
      openSection(viewing + 1);
      return;
    }
    if (local) {
      if (isLastSection) {
        local.onExit();
        return;
      }
      setReached(viewing + 1);
      openSection(viewing + 1);
      return;
    }
    if (isLastSection) {
      complete.mutate(undefined, {
        onSuccess: () => {
          clearLessonAnswers(session.id);
          trackEvent('lesson_completed', { lessonId: lesson.id, blockCount: lesson.blocks.length });
          onCompleted();
          setFinished(true);
        },
      });
      return;
    }
    progress.mutate(section.blocks[section.blocks.length - 1].id, {
      onSuccess: () => {
        setReached(viewing + 1);
        openSection(viewing + 1);
      },
    });
  }

  if (finished) {
    const reward = isFeatureEnabled('journeyProfile') ? complete.data?.reward : undefined;
    const xp = reward?.experience;
    const unlocked = reward?.experience.unlocks.filter(item =>
      item.level > reward.previousLevel && item.level <= reward.experience.level) ?? [];
    const result = lessonResult(lesson.blocks, answers);
    const summary = textOf(lesson, 'summary', 'text');
    const reflection = textOf(lesson, 'reflection', 'prompt');
    return (
      <AppPage noBottomNav className={cx(styles.page, calm && styles.calm)}>
        <CelebrationLayer active={celebrate} />
        <section className={styles.done} aria-labelledby="lesson-done-title">
          <header className={styles.doneHead}>
            <ProgressRing
              value={100}
              size={72}
              strokeWidth={6}
              centerLabel={<Icon name="check" size={28} />}
              label="Урок завершено"
            />
            <h1 id="lesson-done-title" className={styles.doneTitle} tabIndex={-1}>
              Урок завершено
            </h1>
            <p className={styles.doneLesson}>{lesson.title}</p>
          </header>

          {reward && xp && (
            <aside className={styles.doneAside} role="status">
              <p className={styles.doneKicker}>
                <Icon name="sparkles" size={14} />
                {reward.gained ? '+' + reward.gained + ' XP' : 'Повторення'} · Рівень {xp.level}
              </p>
              <p className={styles.doneText}>
                {reward.gained === 0 && 'Досвід за цей урок уже зараховано. '}
                {titleForLevel(reward.previousLevel) !== xp.title
                  ? 'Нове звання «' + xp.title + '»! '
                  : reward.previousLevel < xp.level && 'Новий рівень! '}
                {xp.xp} XP загалом · Ще {xp.next - xp.xp} XP до рівня {xp.level + 1}
              </p>
              {unlocked.length > 0 && (
                <Button variant="tertiary" fullWidth onClick={() => navigate('/profile', {
                  state: { previewLevel: xp.level },
                })}>
                  Приміряти · {unlocked.map(item => choices[item.slot][item.id]).join(', ')}
                </Button>
              )}
            </aside>
          )}

          {result && (
            <p className={styles.doneResult}>
              <strong>
                {result.correct} з {result.total}
              </strong>
              <span>завдань правильно</span>
            </p>
          )}

          {summary && (
            <aside className={styles.doneAside}>
              <p className={styles.doneKicker}>
                <Icon name="star" size={14} /> Що запам'ятати
              </p>
              <p className={styles.doneText}>{summary}</p>
            </aside>
          )}
          {reflection && (
            <aside className={cx(styles.doneAside, styles.doneThink)}>
              <p className={styles.doneKicker}>
                <Icon name="sparkles" size={14} /> Подумай
              </p>
              <p className={styles.doneText}>{reflection}</p>
            </aside>
          )}

          <div className={styles.doneActions}>
            {nextLesson && (
              <Button
                fullWidth
                size="lg"
                className={styles.doneNext}
                onClick={() => navigate(`/learn/lessons/${nextLesson.id}`)}
              >
                <span className={styles.doneNextLabel}>Наступний урок</span>
                <span>{nextLesson.title}</span>
              </Button>
            )}
            {journey ? (
              <Button fullWidth variant={nextLesson ? 'secondary' : 'primary'} onClick={() => navigate('/profile')}>
                Мій профіль{plan.data && ' · ' + plan.data.completed + ' з ' + plan.data.total}
              </Button>
            ) : (
              <Button
                fullWidth
                size="lg"
                variant={nextLesson ? 'secondary' : 'primary'}
                onClick={() => {
                  trackEvent('today_action_selected', { action: 'post_lesson_practice' });
                  navigate('/practice');
                }}
              >
                Закріпити практикою
              </Button>
            )}
            <button type="button" className={styles.doneLink} onClick={() => navigate(moduleHref)}>
              До модуля
            </button>
          </div>
        </section>
      </AppPage>
    );
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      <AppPage noBottomNav className={cx(styles.page, styles.reader, calm && styles.calm)}>
        {/* F5: the stepper stays on screen while the section scrolls. */}
        <div className={styles.readerBar}>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => (local ? local.onExit() : navigate(moduleHref))}
            aria-label="Закрити урок"
          >
            <Icon name="close" size={16} />
          </button>
          <nav className={styles.stepper} aria-label="Розділи уроку">
            <ol>
              {sections.map((s, i) => {
                const done = i < reached;
                const current = i === viewing;
                return (
                  <li key={s.kind}>
                    <button
                      type="button"
                      className={cx(styles.step, done && styles.stepDone, current && styles.stepCurrent)}
                      disabled={i > reached}
                      aria-current={current ? 'step' : undefined}
                      onClick={() => openSection(i)}
                    >
                      <span className={styles.stepBar} aria-hidden="true" />
                      <span className={styles.stepLabel}>{s.title}</span>
                      {done && <span className="sr-only"> — пройдено</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
            {section && (
              <p className={styles.stepCaption} aria-hidden="true">
                {section.title} · {viewing + 1} з {sections.length}
              </p>
            )}
          </nav>
        </div>

        {/* Only this middle part scrolls; the bars above and below never move. */}
        <div ref={scrollRef} className={styles.readerScroll}>
        {/* The title introduces the lesson once; later sections start with content. */}
        {viewing === 0 ? (
          <header className={styles.lessonHead}>
            <h1 className={styles.lessonTitle}>{lesson.title}</h1>
            {lesson.description && <p className={styles.lessonReference}>{lesson.description}</p>}
          </header>
        ) : (
          <h1 className="sr-only">{lesson.title}</h1>
        )}

        {steps && steps.length > 1 && (
          <nav className={styles.tasks} aria-label="Завдання">
            <p className={styles.taskCounter} role="status">
              Завдання {step + 1} з {steps.length}
            </p>
            <ol>
              {steps.map((blocks, i) => {
                const task = blocks.find(isInteractiveBlock);
                const answer = task ? answers[task.id] : undefined;
                // Forward only past answered tasks, as with «Далі».
                const open = i <= step || steps.slice(0, i).every((s) => stepDone(s, answers));
                const state = !answer?.done ? '' : answer.correct === false ? styles.taskMissed : styles.taskRight;
                return (
                  <li key={task?.id ?? i}>
                    <button
                      type="button"
                      className={cx(styles.taskDot, state, i === step && styles.taskNow)}
                      disabled={!open}
                      aria-current={i === step ? 'step' : undefined}
                      aria-label={`Завдання ${i + 1}${answer?.done ? (answer.correct === false ? ', з помилкою' : ', виконано') : ''}`}
                      onClick={() => setTaskAt(i)}
                    >
                      <span aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        {/* Keyed by section and task: each screen enters once (§10.5, WS6). */}
        <div key={`${viewing}-${step}`} className={cx(styles.blocksStack, styles.sectionEnter)}>
          <LessonActionSlot.Provider value={actionSlot}>
          {section ? (
            shown.map((block, i) => {
              // A note after the task explains it — keep it until the answer is in.
              const afterTask = steps && shown.slice(0, i).some(isRequiredBlock);
              if (afterTask && waiting.length > 0) return null;
              // Interactive blocks read as a distinct "task" surface (DESIGN_RULES §8.8);
              // one task on the screen needs no surface around it.
              return isInteractiveBlock(block) ? (
                <section key={block.id} className={steps ? styles.taskOpen : styles.taskCard} data-block-id={block.id}>
                  <LessonBlockRenderer block={block} richBlocks />
                </section>
              ) : (
                <LessonBlockRenderer key={block.id} block={block} richBlocks />
              );
            })
          ) : (
            <p>У цьому уроці ще немає вмісту.</p>
          )}
          </LessonActionSlot.Provider>
        </div>

        </div>

        <div className={styles.readerAction}>
          {progress.isError && (
            <p className={styles.lockHint} role="alert">
              Не вдалося зберегти крок. Натисніть «Далі» ще раз.
            </p>
          )}
          {isLastSection && complete.isError && (
            <p className={styles.lockHint} role="alert">
              Не вдалося підтвердити завершення. Зачекайте трохи й натисніть «Завершити урок» ще раз.
            </p>
          )}
          {locked && showHint && (
            <p className={styles.lockHint} role="status">
              Спершу дай відповідь на завдання вище
            </p>
          )}
          {taskHasAction && <div ref={setActionSlot} />}
          {!taskHasAction && (
          <Button
            fullWidth
            size="lg"
            onClick={advance}
            aria-disabled={locked || undefined}
            className={cx(locked && styles.actionLocked)}
            disabled={progress.isPending || complete.isPending || !section}
          >
            {moreSteps
              ? 'Наступне завдання'
              : isLastSection
                ? local ? 'Готово' : 'Завершити урок'
                : `Далі: ${sections[viewing + 1]?.title ?? ''}`}
          </Button>
          )}
        </div>
      </AppPage>
    </LessonAnswersProvider>
  );
}
