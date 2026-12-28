import { Suspense, useState } from 'react';
import { FriendPanel } from '../../social/FriendsButton';
import type { KahootPlayer } from '../../../types/kahoot';
import { isFeatureEnabled } from '../../../lib/flags';
import styles from './Kahoot.module.css';

export function visibleJourney(player?: KahootPlayer) {
  return isFeatureEnabled('designSystemV2') && isFeatureEnabled('journeyProfile') ? player?.journey : undefined;
}

export function PlayerName({ player, className, inLobby }: { inLobby?: boolean; player: KahootPlayer; className?: string }) {
  const [open, setOpen] = useState(false);
  const journey = visibleJourney(player);
  if (!journey) return <span className={className}>{player.name}</span>;
  const name = <>
    <span>{player.name}</span>
    <small className={styles.journeyTitle}>{journey.title} · Рівень {journey.level}</small>
  </>;
  if (!player.profileId) return <span className={styles.participant}>{name}</span>;
  return <>
    <button type="button" className={styles.participant} onClick={() => setOpen(true)}>{name}</button>
    {open && <Suspense fallback={null}>
      <FriendPanel initialId={player.profileId} present={inLobby ? [player.profileId] : undefined} close={() => setOpen(false)} />
    </Suspense>}
  </>;
}
