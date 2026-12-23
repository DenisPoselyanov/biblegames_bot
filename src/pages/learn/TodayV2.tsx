/**
 * Today, design-v2 («Тиха розкіш»): greeting, one thin streak/goal line, one
 * scene card with the single primary action, the verse as a plain quote, and
 * two quiet rows. Data and priorities are the same as the legacy render in
 * `Today.tsx` (spec §9.2): active lesson > due review > done / start.
 */
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { TodayView } from '../../../contracts/api/learning';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import { Button, HeroCard, ListRow, Pill } from '../../components/ui';
import { plural } from '../../lib/plural';
import { trackEvent } from '../../lib/telemetry';
import { useReviewDue } from '../../queries/useLearning';
import styles from './TodayV2.module.css';

type TodayAction = 'continue_lesson' | 'review' | 'start_learning' | 'quick_practice' | 'quick_review';

/** Local time, not server data — a greeting is presentation, not a fact the backend needs to own. */
function greetingForHour(hour: number): string {
  if (hour < 5) return 'Доброї ночі';
  if (hour < 12) return 'Доброго ранку';
  if (hour < 18) return 'Доброго дня';
  return 'Доброго вечора';
}

export function TodayGreeting({ name }: { name: string }) {
  return (
    <h1 className={styles.greeting}>
      {greetingForHour(new Date().getHours())}, {name}
    </h1>
  );
}

export function TodayV2({ data, userId }: { data: TodayView; userId: string }) {
  const navigate = useNavigate();
  const reviewDue = useReviewDue(userId);
  const { dailyGoal, streak, verseOfDay } = data;

  const go = (action: TodayAction, to: string) => {
    trackEvent('today_action_selected', { action });
    navigate(to);
  };

  return (
    <>
      <div className={styles.statusLine}>
        <span className={styles.streak}>
          <Icon name="fire" size={18} className={styles.streakIcon} />
          {streak.days > 0
            ? `${streak.days} ${plural(streak.days, 'день', 'дні', 'днів')} поспіль`
            : 'Почни серію сьогодні'}
        </span>
        <span className={styles.goal}>
          Ціль дня: {dailyGoal.completed} з {dailyGoal.target}
        </span>
      </div>

      <TodayHero data={data} go={go} />

      {verseOfDay && (
        <figure className={styles.verse}>
          <blockquote className={styles.verseText}>«{verseOfDay.text}»</blockquote>
          <figcaption className={styles.verseRef}>
            {verseOfDay.reference} · {verseOfDay.translation}
          </figcaption>
        </figure>
      )}

      <div className={styles.rows}>
        <ListRow
          leading={<Icon name="rotate-ccw" size={20} />}
          title="Повторення"
          trailing={<ReviewCount count={reviewDue.data?.dueCount} />}
          navigates
          onClick={() => go('quick_review', '/review')}
        />
        <ListRow
          leading={<Icon name="target" size={20} />}
          title="Практика"
          navigates
          onClick={() => go('quick_practice', '/practice')}
        />
      </div>
    </>
  );
}

/** No number until the server has given one: a failed load is not "nothing due". */
function ReviewCount({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <span className={count > 0 ? styles.reviewDue : styles.reviewNone}>
      {count > 0 ? `${count} ${plural(count, 'готове', 'готові', 'готових')}` : 'Поки нічого'}
    </span>
  );
}

function TodayHero({ data, go }: { data: TodayView; go: (action: TodayAction, to: string) => void }) {
  const { activeLesson, dueReview, dailyGoal } = data;

  if (activeLesson) {
    const { lesson } = activeLesson;
    return (
      <HeroCard
        tone="cover"
        coverSeed={lesson.planId}
        badges={<Pill tone="onColor">Урок дня</Pill>}
        title={lesson.title}
        description={lesson.description ?? undefined}
        footer={
          <HeroAction icon="play-solid" onClick={() => go('continue_lesson', `/learn/lessons/${lesson.id}`)}>
            Продовжити урок
          </HeroAction>
        }
      />
    );
  }

  if (dueReview) {
    return (
      <HeroCard
        tone="cover"
        coverSeed={dueReview.lessonId}
        badges={<Pill tone="onColor">Час повторити</Pill>}
        title={dueReview.title}
        footer={
          <HeroAction onClick={() => go('review', `/learn/lessons/${dueReview.lessonId}`)}>Повторити</HeroAction>
        }
      />
    );
  }

  if (dailyGoal.completed >= dailyGoal.target) {
    return (
      <HeroCard
        tone="cover"
        coverSeed="goal-done"
        coverScene="mountain"
        title="На сьогодні все"
        description="Ціль дня виконано. Можеш відпочити або пройти ще один урок."
        footer={<HeroAction onClick={() => go('start_learning', '/learn')}>Обрати ще урок</HeroAction>}
      />
    );
  }

  return (
    <HeroCard
      tone="cover"
      coverSeed="start-learning"
      coverScene="path"
      title={dailyGoal.completed > 0 ? 'Обери наступний урок' : 'Розпочни навчання'}
      description="Обери план, і тут з’явиться твій наступний урок."
      footer={<HeroAction onClick={() => go('start_learning', '/learn')}>До навчання</HeroAction>}
    />
  );
}

function HeroAction({ icon, onClick, children }: { icon?: IconName; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="onColor" size="lg" fullWidth onClick={onClick}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </Button>
  );
}
