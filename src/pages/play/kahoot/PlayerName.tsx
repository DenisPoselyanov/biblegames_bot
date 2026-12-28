import type { KahootPlayer } from '../../../types/kahoot';
import { isFeatureEnabled } from '../../../lib/flags';
import styles from './Kahoot.module.css';

export function visibleJourney(player?: KahootPlayer) {
  return isFeatureEnabled('designSystemV2') && isFeatureEnabled('journeyProfile') ? player?.journey : undefined;
}

export function PlayerName({ player, className }: { player: KahootPlayer; className?: string }) {
  const journey = visibleJourney(player);
  if (!journey) return <span className={className}>{player.name}</span>;
  return (
    <span className={styles.participant}>
      <span>{player.name}</span>
      <small className={styles.journeyTitle}>{journey.title} · Рівень {journey.level}</small>
    </span>
  );
}
