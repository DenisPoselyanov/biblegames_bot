import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { art, choices, type ArtSlot } from '../../../design/profile-kit/runtime.mjs';
import { useMotionCapabilities } from '../../components/motion';
import { BottomSheet, Button, ProgressBar, SectionHeader } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getAvatarById } from '../../data/cosmetics';
import { computeWisdomProgress, formatRankLabel } from '../../lib/practiceProgression';
import { DIFFICULTIES, DIFFICULTY_ORDER, type PlayerProfile } from '../../types';
import { hasApi } from '../../lib/apiClient';
import { usePlanProgress } from '../../queries/useLearning';
import { awards, initial, loadAppearance, motifs, saveAppearance, showcase, type Appearance } from './appearance';
import styles from './JourneyProfile.module.css';

const src = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const shortTitle: Partial<Record<keyof typeof motifs, string>> = {
  'flawless-level': 'Без помилок',
  'biblical-millionaire': 'Мільйонер',
  'review-master': 'Повторення',
};
const labels: Record<ArtSlot, string> = {
  background: 'Краєвид', sky: 'Палітра', air: 'Атмосфера', event: 'Небо', traveler: 'Аватар', frame: 'Рамка',
};

function Portrait({ appearance, emoji }: { appearance: Appearance; emoji?: string }) {
  const { avatar, frame } = art.compose(appearance.recipe);
  const shop = emoji && appearance.shopAvatar;
  return (
    <span className={styles.portrait}>
      {shop && <span>{emoji}</span>}
      <img alt="" src={src(shop ? frame : avatar)} />
    </span>
  );
}

function Editor({ current, emoji, apply, close }: {
  current: Appearance;
  emoji?: string;
  apply: (value: Appearance) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(current);
  const [slot, setSlot] = useState<ArtSlot>('background');
  const face = slot === 'traveler' || slot === 'frame';
  const { recipe } = draft;
  const useShop = slot === 'traveler' && emoji && draft.shopAvatar;
  return (
    <div className={styles.editor}>
      {face ? <Portrait appearance={draft} emoji={emoji} /> :
        <img className={styles.preview} src={src(art.compose(recipe).cover)} alt="Попередній перегляд обкладинки" />}
      <div className={styles.tabs}>
        {(Object.keys(labels) as ArtSlot[]).map(key => (
          <button key={key} aria-pressed={slot === key} onClick={() => setSlot(key)}>{labels[key]}</button>
        ))}
      </div>
      <div className={styles.grid} key={slot}>
        {slot === 'traveler' && emoji && (
          <button aria-pressed={draft.shopAvatar} onClick={() => setDraft({ ...draft, shopAvatar: true })}>
            <span className={styles.emoji}>{emoji}</span>З крамниці
          </button>
        )}
        {Object.entries(choices[slot]).map(([id, name]) => (
          <button key={id} aria-pressed={!useShop && recipe[slot] === id}
            onClick={() => setDraft({ ...draft, shopAvatar: slot === 'traveler' ? false : draft.shopAvatar,
              recipe: { ...recipe, [slot]: id } })}>
            <img className={face ? styles.small : styles.thumb} src={src(art.thumbnail(slot, id, recipe))} alt="" />
            {name}
          </button>
        ))}
      </div>
      <p className={styles.note}>Оформлення видно лише вам на цьому пристрої.</p>
      <div className={styles.actions}>
        <Button variant="tertiary" onClick={close}>Скасувати</Button>
        <Button onClick={() => apply(draft)}>Застосувати</Button>
      </div>
      <Button variant="tertiary" onClick={() => setDraft({ ...initial, pin: draft.pin })}>Початковий вигляд</Button>
    </div>
  );
}

export default function JourneyProfile({ profile, displayName, userId }: {
  profile: PlayerProfile; displayName: string; userId: string;
}) {
  const [appearance, setAppearance] = useState(() => loadAppearance(userId));
  const [sheet, setSheet] = useState<'edit' | 'awards' | null>(null);
  const [paused, setPaused] = useState(false);
  const { showToast } = useToast();
  const { effectiveIntensity, deviceTier } = useMotionCapabilities();
  const { recipe } = appearance;
  const { cover, animated } = useMemo(() => art.compose(recipe), [recipe]);
  const canMove = animated && effectiveIntensity === 'full' && deviceTier === 'standard';
  const rank = profile.playerRank;
  const progress = computeWisdomProgress(rank);
  const tier = DIFFICULTY_ORDER[rank.tier] + 1;
  const max = tier === DIFFICULTIES.length && rank.plaque === 1;
  const journey = usePlanProgress(hasApi() ? 'journey-second-chance' : undefined);
  const plan = journey.data;
  const unlockedIds: string[] = [
    ...(plan?.milestones ?? []),
    ...ACHIEVEMENTS.filter(a => profile.achievements.includes(a.id)).map(a => a.id),
  ];
  const earned = showcase(unlockedIds, appearance.pin);
  const emoji = getAvatarById(profile.avatar)?.emoji;
  const close = () => setSheet(null);
  function apply(next: Appearance) {
    if (!saveAppearance(userId, next)) {
      showToast('Не вдалося зберегти зміни на пристрої', 'error');
      return;
    }
    setAppearance(next);
    close();
  }

  return (
    <section className={styles.panel} aria-label="Мій профіль">
      <div className={styles.scene}>
        <img className={styles.cover} alt={choices.background[recipe.background] + ' · ' + choices.event[recipe.event]}
          src={src(canMove && !paused && !sheet ? animated : cover)} />
        {canMove && <button className={styles.pause} onClick={() => setPaused(!paused)}>
          {paused ? 'Увімкнути рух' : 'Без руху'}
        </button>}
      </div>
      <button className={styles.avatar} onClick={() => setSheet('edit')} aria-label="Змінити оформлення">
        <Portrait appearance={appearance} emoji={emoji} />
      </button>
      <h2 className={styles.name}>{displayName}</h2>
      <p className={styles.rank}>{formatRankLabel(rank.tier, rank.plaque)}</p>
      <Link to="/progress" className={styles.progress}>
        <span className={styles.row}><strong>Ранг {tier} з {DIFFICULTIES.length}</strong>
          {!max && <span>{progress.current} / {progress.required}</span>}</span>
        <ProgressBar label={rank.plaque > 1 ? progress.label.replace('До плашки', 'До ступеня') : progress.label} value={max ? 100 : 100 * progress.current / progress.required} />
      </Link>
      <div className={styles.stats}>
        <span><b>{rank.wisdomPoints}</b>мудрості</span>
        <Link to="/shop"><b>{profile.coins}</b>монет</Link>
        <span><b>{profile.streakDays}</b>днів поспіль</span>
      </div>
      {plan && plan.total > 0 && (
        <Link className={styles.progress} to={plan.next ? '/learn/lessons/' + plan.next.id : '/learn/plans/journey-second-chance'}>
          <span className={styles.row}><strong>Біблійна подорож</strong>{plan.completed} з {plan.total}</span>
          <ProgressBar value={100 * plan.completed / plan.total}
            label={plan.next ? (plan.completed ? 'Далі · ' : 'Почати · ') + plan.next.title : 'Цикл завершено · До карти уроків'} />
        </Link>
      )}
      {journey.isError && <Button variant="tertiary" onClick={() => void journey.refetch()}>Оновити прогрес подорожі</Button>}
      <SectionHeader title="Мої нагороди" actionLabel="Усі" onAction={() => setSheet('awards')} />
      {earned.length ? (
        <div className={styles.medals}>
          {earned.map(a => <button key={a.id} aria-label={a.title} onClick={() => setSheet('awards')}>
            <img src={src(art.badge(motifs[a.id]))} alt="" />{shortTitle[a.id] ?? a.title}
          </button>)}
        </div>
      ) : <p className={styles.note}>{plan ? 'Завершіть один урок, щоб здобути першу відзнаку.' : 'Пройдіть рівень без помилок і здобудьте першу відзнаку.'}</p>}
      <Button variant="secondary" fullWidth onClick={() => setSheet('edit')}>Оформити профіль</Button>
      <BottomSheet open={sheet !== null} onClose={close} title={sheet === 'edit' ? 'Оформлення' : 'Мої нагороди'}>
        {sheet === 'edit' && <Editor current={appearance} emoji={emoji} apply={apply} close={close} />}
        {sheet === 'awards' && <>
          {(plan ? awards : ACHIEVEMENTS).map(a => {
            const unlocked = unlockedIds.includes(a.id);
            return <div className={styles.award} key={a.id}>
              <img className={styles.small} alt="" src={src(art.badge(motifs[a.id]))} />
              <div><b>{a.title}</b><p className={styles.note}>{a.description}</p>
                {!unlocked ? 'Ще не здобуто' : earned[0]?.id === a.id ? 'На першому місці' :
                  <Button variant="tertiary" onClick={() => apply({ ...appearance, pin: a.id })}>На перше місце</Button>}
              </div>
            </div>;
          })}
          <Button fullWidth onClick={close}>Закрити</Button>
        </>}
      </BottomSheet>
    </section>
  );
}
