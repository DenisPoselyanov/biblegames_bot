import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { awardsFrom } from '../../../contracts/schemas/competition';
import { Icon } from '../../components/Icon';
import { Button, ListRow, Pill } from '../../components/ui';
import { AwardShelf } from './AwardShelf';
import { placeOf } from './standing';
import { ratingsEnabled, socialEnabled, useFriends, useRating } from './useFriends';
import styles from './FriendsButton.module.css';

export const FriendPanel = lazy(() => import('./FriendPanel'));

/** `hub` is the profile block: chosen cups, then friends and the weekly rating. */
export function FriendsButton({ code, initialId, present, hub }: {
  code?: string; initialId?: string; present?: string[]; hub?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const met = hub ? params.get('friend') ?? undefined : undefined;
  const [open, setOpen] = useState(Boolean(initialId || met));
  const [rating, setRating] = useState(false);
  const [selected, setSelected] = useState(initialId);
  const { data } = useFriends();
  const ranked = Boolean(hub) && ratingsEnabled();
  const { data: mine } = useRating(ranked);
  if (!socialEnabled()) return null;
  const count = data?.contacts.filter(c => c.relation === 'incoming' || c.invitation?.incoming).length;
  const show = (toRating: boolean) => { setRating(toRating); setOpen(true); };

  const points = mine?.rows.find(row => row.self)?.scores.total ?? 0;
  const shown = ranked && mine ? awardsFrom(mine.trophies).filter(a => mine.showcase.includes(a.id)) : [];
  const standing = !mine ? 'Змагання між друзями'
    : !mine.compete ? 'Приєднуйтесь до змагання друзів'
    : points ? `Ваше місце: ${placeOf(mine.rows.map(r => r.scores.total), points)} · балів: ${points}`
    : 'Цього тижня ще без балів';

  return <>
    {ranked ? <div className={styles.hub}>
      {shown.length > 0 && <AwardShelf label="Мої кубки" awards={shown} />}
      <ListRow leading={<Icon name="trophy" size={20} />} title="Рейтинг тижня" subtitle={standing}
        navigates onClick={() => show(true)} />
      <ListRow leading={<Icon name="users" size={20} />} title="Друзі"
        trailing={count ? <Pill tone="accent">{count}</Pill> : undefined} navigates onClick={() => show(false)} />
    </div> : <Button fullWidth variant="secondary" onClick={() => show(false)}>
      {(code ? 'Запросити друзів' : 'Друзі') + (count ? ' · ' + count : '')}
    </Button>}
    {open && <Suspense fallback={<p>Завантажуємо…</p>}>
      <FriendPanel initialRating={rating} present={present} initialId={selected} code={code} met={met}
        close={() => {
          setOpen(false); setSelected(undefined);
          if (met) setParams({}, { replace: true });
        }} />
    </Suspense>}
  </>;
}
