import { lazy, Suspense, useState } from 'react';
import { Button } from '../../components/ui';
import { socialEnabled, useFriends } from './useFriends';

export const FriendPanel = lazy(() => import('./FriendPanel'));

export function FriendsButton({ code, initialId, present }: { code?: string; initialId?: string; present?: string[] }) {
  const [open, setOpen] = useState(Boolean(initialId));
  const [selected, setSelected] = useState(initialId);
  const { data } = useFriends();
  if (!socialEnabled()) return null;
  const count = data?.contacts.filter(c => c.relation === 'incoming' || c.invitation?.incoming).length;
  return <>
    <Button fullWidth variant="secondary" onClick={() => setOpen(true)}>
      {code ? 'Запросити друзів' : 'Друзі та запрошення'}{count ? ' · ' + count : ''}
    </Button>
    {open && <Suspense fallback={<p>Завантажуємо…</p>}>
      <FriendPanel present={present} initialId={selected} code={code} close={() => { setOpen(false); setSelected(undefined); }} />
    </Suspense>}
  </>;
}
