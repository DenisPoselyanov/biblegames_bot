/**
 * Profile, design-v2 (owner decision, «Короткий профіль»): who you are, three
 * records, achievements, and a short list of links. Colour themes live only in
 * «Оформлення»; the rank ladder and mastery live only in «Прогрес».
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AchievementBadge,
  AppPage,
  Dialog,
  IconButton,
  ListRow,
  PageHeader,
  ProgressRing,
  SectionHeader,
  SegmentedControl,
} from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getAvatarById, getCosmeticThemeById } from '../../data/cosmetics';
import { useResolvedProfile } from '../../hooks/domain/useProfileWriter';
import { usePreferences } from '../../hooks/usePreferences';
import { useTelegram } from '../../hooks/useTelegram';
import { plural } from '../../lib/plural';
import { computeWisdomProgress, formatRankLabel } from '../../lib/practiceProgression';
import { haptic } from '../../lib/telegram';
import styles from './ProfileCompact.module.css';

const DARK_THEME_ID = 'aurora';
const LIGHT_THEME_ID = 'aurora-light';
const VISIBLE_ACHIEVEMENTS = 3;

export function ProfileCompact({ onInvite }: { onInvite: () => void }) {
  const navigate = useNavigate();
  const profile = useResolvedProfile();
  const { activeTheme, setActiveTheme } = usePreferences();
  const { displayName } = useTelegram();
  const { showToast } = useToast();
  const [showAll, setShowAll] = useState(false);

  const unlocked = ACHIEVEMENTS.filter((a) => profile.achievements.includes(a.id));
  const locked = ACHIEVEMENTS.filter((a) => !profile.achievements.includes(a.id));
  const avatarEmoji = profile.avatar ? getAvatarById(profile.avatar)?.emoji : undefined;
  const wisdom = computeWisdomProgress(profile.playerRank);
  const wisdomPct =
    wisdom.required > 0 ? Math.min(100, Math.round((wisdom.current / wisdom.required) * 100)) : 100;

  const handleModeChange = (mode: 'dark' | 'light') => {
    haptic.selection();
    if (!setActiveTheme(mode === 'light' ? LIGHT_THEME_ID : DARK_THEME_ID)) {
      showToast('Не вдалося застосувати тему', 'error');
    }
  };

  return (
    <AppPage>
      <PageHeader
        title="Профіль"
        action={<IconButton icon="settings" label="Налаштування" onClick={() => navigate('/profile/settings')} />}
      />

      <div className={styles.identity}>
        <ProgressRing
          value={wisdomPct}
          size={84}
          strokeWidth={4}
          label="Прогрес рангу"
          centerLabel={
            avatarEmoji ? <span className={styles.avatar}>{avatarEmoji}</span> : <Icon name="user" size={32} />
          }
        />
        <div className={styles.identityText}>
          <p className={styles.name}>{displayName}</p>
          <p className={styles.rank}>{formatRankLabel(profile.playerRank.tier, profile.playerRank.plaque)}</p>
        </div>
      </div>

      <dl className={styles.records}>
        <Record value={profile.streakDays} label={`${plural(profile.streakDays, 'день', 'дні', 'днів')} поспіль`} />
        <Record
          value={profile.millionaireWins}
          label={`${plural(profile.millionaireWins, 'перемога', 'перемоги', 'перемог')} у Мільйонері`}
        />
        <Record value={profile.survivalHighScore} label="рекорд Виживання" />
      </dl>

      <section>
        <SectionHeader title="Досягнення" actionLabel="Усі" onAction={() => setShowAll(true)} />
        {unlocked.length === 0 ? (
          <p className={styles.empty}>Перше досягнення з’явиться тут після уроків та ігор.</p>
        ) : (
          <div className={styles.achievements}>
            {unlocked.slice(0, VISIBLE_ACHIEVEMENTS).map((a) => (
              <AchievementBadge key={a.id} icon={a.icon} label={a.title} />
            ))}
          </div>
        )}
      </section>

      <SegmentedControl
        label="Режим оформлення"
        value={activeTheme === LIGHT_THEME_ID ? 'light' : 'dark'}
        onChange={handleModeChange}
        options={[
          { value: 'dark', label: 'Темний' },
          { value: 'light', label: 'Світлий' },
        ]}
      />

      <div>
        <ListRow
          leading={<Icon name="brain" size={20} />}
          title="Прогрес навчання"
          navigates
          onClick={() => navigate('/progress')}
        />
        <ListRow
          leading={<Icon name="star" size={20} />}
          title="Оформлення"
          trailing={<span className={styles.rowValue}>{getCosmeticThemeById(activeTheme)?.title}</span>}
          navigates
          onClick={() => navigate('/profile/themes')}
        />
        <ListRow
          leading={<Icon name="community" size={20} />}
          title="Спільнота"
          navigates
          onClick={() => navigate('/social/communities')}
        />
        <ListRow
          leading={<Icon name="shop" size={20} />}
          title="Крамниця"
          trailing={
            <span className={styles.rowValue}>
              {profile.coins} {plural(profile.coins, 'монета', 'монети', 'монет')}
            </span>
          }
          navigates
          onClick={() => navigate('/shop')}
        />
        <ListRow leading={<Icon name="users" size={20} />} title="Запросити друга" navigates onClick={onInvite} />
      </div>

      <Dialog open={showAll} onClose={() => setShowAll(false)} title="Досягнення">
        <p className={styles.groupLabel}>Відкрито: {unlocked.length}</p>
        <div className={styles.achievements}>
          {unlocked.map((a) => (
            <AchievementBadge key={a.id} icon={a.icon} label={a.title} />
          ))}
        </div>
        {locked.length > 0 && (
          <>
            <p className={styles.groupLabel}>Ще попереду: {locked.length}</p>
            <div className={styles.achievements}>
              {locked.map((a) => (
                <AchievementBadge key={a.id} icon={a.icon} label={a.title} locked />
              ))}
            </div>
          </>
        )}
      </Dialog>
    </AppPage>
  );
}

function Record({ value, label }: { value: number; label: string }) {
  return (
    <div className={styles.record}>
      <dt className={styles.recordLabel}>{label}</dt>
      <dd className={styles.recordValue}>{value}</dd>
    </div>
  );
}
