import { lazy, Suspense, useState } from 'react';
import { Button } from '../../components/ui';
import { awardsFrom } from '../../../contracts/schemas/competition';
import { art } from '../../../design/profile-kit/runtime.mjs';
import { socialEnabled, useFriends, useRating } from './useFriends';
import styles from './FriendPanel.module.css';

export const FriendPanel = lazy(() => import('./FriendPanel'));

export function FriendsButton({ code, initialId, present, rating }: {
  code?: string; initialId?: string; present?: string[]; rating?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(initialId));
  const [selected, setSelected] = useState(initialId);
  const { data } = useFriends();
  const { data: mine } = useRating(Boolean(rating));
  const shown = rating && mine ? awardsFrom(mine.trophies).filter(a => mine.showcase.includes(a.id)) : [];
  if (!socialEnabled()) return null;
  const count = data?.contacts.filter(c => c.relation === 'incoming' || c.invitation?.incoming).length;
  return <>
    {shown.length > 0 && <ul className={styles.shelf} aria-label="Мої кубки">
      {shown.map(a => <li key={a.id} className={styles.award}>
        <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.badge(a.motif))} alt="" />
        <span>{a.title}</span><small>{a.detail}</small>
      </li>)}
    </ul>}
    <Button fullWidth variant="secondary" onClick={() => setOpen(true)}>
      {rating ? 'Рейтинг тижня та нагороди'
        : (code ? 'Запросити друзів' : 'Друзі та запрошення') + (count ? ' · ' + count : '')}
    </Button>
    {open && <Suspense fallback={<p>Завантажуємо…</p>}>
      <FriendPanel initialRating={rating} present={present} initialId={selected} code={code} close={() => { setOpen(false); setSelected(undefined); }} />
    </Suspense>}
  </>;
}
