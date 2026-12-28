import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { Contact, FriendAction, FriendInbox, FriendSettings, PlayerCard } from '../../../contracts/api/friends';
import { art } from '../../../design/profile-kit/runtime.mjs';
import { useAuthSession } from '../../context/AuthSessionContext';
import { BottomSheet, Button } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { awards, loadAppearance, motifs } from '../profile/appearance';
import { frameStage, JourneyFrame } from '../profile/JourneyFrame';
import profile from '../profile/JourneyProfile.module.css';
import RatingPanel from './RatingPanel';
import { ratingsEnabled, sendFriendAction, useFriends, useRating } from './useFriends';
import styles from './FriendPanel.module.css';

const svg = (markup: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);

function Hero({ card }: { card: PlayerCard }) {
  const images = card.look && art.compose(card.look);
  return <div className={styles.hero}>
    {images && <>
      <div className={profile.panel} data-stage={frameStage(card.journey.level)}>
        <div className={styles.image}>
          <img src={svg(images.cover)} alt="" />
          <JourneyFrame stage={frameStage(card.journey.level)} />
        </div>
      </div>
      <img className={styles.avatar} src={svg(images.avatar)} alt="" />
    </>}
    <h3>{card.alias}</h3>
    <p className={styles.accent}>{card.journey.title} · Рівень {card.journey.level}</p>
    {card.honor && <p className={styles.accent}>Титул: {card.honor}</p>}
    {card.medals.length > 0 && <div className={styles.medals}>
      {card.medals.map(id => <span key={id}>
        <img src={svg(art.badge(motifs[id]))} alt="" />{awards.find(a => a.id === id)?.title}
      </span>)}
    </div>}
    {card.awards.length > 0 && <ul className={styles.shelf} aria-label="Нагороди змагань">
      {card.awards.map(a => <li key={a.id} className={styles.award}>
        <img src={svg(art.badge(a.motif))} alt="" /><span>{a.title}</span><small>{a.detail}</small>
      </li>)}
    </ul>}
  </div>;
}

function Settings({ inbox, submit, busy }: {
  inbox: FriendInbox; submit: (action: FriendAction) => void; busy: boolean;
}) {
  const { userId } = useAuthSession();
  const [alias, setAlias] = useState(inbox.settings.alias);
  const [visibility, setVisibility] = useState(inbox.settings.visibility);
  const { showToast } = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(inbox.id);
      showToast('Код скопійовано', 'success');
    } catch { showToast('Виділіть код і скопіюйте вручну', 'info'); }
  }
  return <>
    <label>Ігровий псевдонім
      <input className={styles.field} maxLength={24} value={alias} onChange={e => setAlias(e.target.value)} />
    </label>
    <label>Хто бачить оформлення й відзнаки подорожі
      <select className={styles.field} value={visibility}
        onChange={e => setVisibility(e.target.value as FriendSettings['visibility'])}>
        <option value="basic">Лише я</option>
        <option value="friends">Мої друзі</option>
        <option value="everyone">Усі гравці</option>
      </select>
    </label>
    <p className={styles.hint}>Псевдонім, звання й рівень видно за вашим кодом і у спільній грі. Збережіть картку, щоб оновити краєвид і портрет мандрівника з цього пристрою.</p>
    <Button disabled={busy || alias.trim().length < 2} onClick={() => submit({ type: 'settings',
      settings: { alias, visibility, look: visibility === 'basic' ? null : loadAppearance(userId).recipe },
    })}>Зберегти картку</Button>
    <h3>Мій код гравця</h3>
    <p className={styles.code}>{inbox.id}</p>
    <Button variant="secondary" onClick={copy}>Скопіювати код</Button>
  </>;
}

const alerts: Partial<Record<FriendAction['type'], string>> = {
  request: 'Заявку надіслано', accept: 'Тепер ви друзі', decline: 'Заявку відхилено', cancel: 'Заявку скасовано',
  invite: 'Запрошення надіслано', revoke: 'Запрошення відкликано', dismiss: 'Запрошення відхилено',
  block: 'Гравця заблоковано', unblock: 'Гравця розблоковано', remove: 'Гравця видалено з друзів',
  settings: 'Картку збережено',
};

export default function FriendPanel({ initialId, code, close, present = [], initialRating = false }: {
  initialId?: string; code?: string; close: () => void; present?: string[]; initialRating?: boolean;
}) {
  const [ratingOpen, openRating] = useState(initialRating);
  const [selected, select] = useState(initialId);
  const [settings, edit] = useState(false);
  const [input, setInput] = useState('');
  const [confirm, setConfirm] = useState<'remove' | 'block'>();
  const { showToast } = useToast();
  const { userId } = useAuthSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const inbox = useFriends();
  const rating = useRating(ratingOpen);
  const details = useQuery({
    queryKey: ['friends', userId, 'profile', selected],
    enabled: Boolean(selected),
    gcTime: 0,
    refetchInterval: 30_000,
    retry: false,
    queryFn: async () => {
      const result = await sendFriendAction({ type: 'view', id: selected! });
      if (!('journey' in result)) throw new Error('Профіль недоступний');
      return result;
    },
  });
  const mutation = useMutation({
    mutationFn: sendFriendAction,
    onSuccess: (result, action) => {
      if ('contacts' in result) client.setQueryData(['friends', userId, 'inbox'], result);
      if ('rows' in result) client.setQueryData(['friends', userId, 'rating'], result);
      else void client.invalidateQueries({ queryKey: ['friends', userId, 'rating'] });
      void client.invalidateQueries({ queryKey: ['friends', userId, 'profile'] });
      showToast(alerts[action.type] ?? 'Готово', 'success');
      setConfirm(undefined);
      if (action.type === 'settings') { edit(false); select(inbox.data?.id); }
      if (['remove','block','decline','unblock'].includes(action.type)) select(undefined);
    },
  });
  const busy = mutation.isPending;
  const send = (action: FriendAction) => mutation.mutate(action);
  const back = () => {
    // From a card opened in the table, step back to the table first.
    if (!selected) openRating(false);
    select(undefined); edit(false); setConfirm(undefined); mutation.reset();
  };
  const card = details.data;
  const list = inbox.data?.contacts ?? [];
  const incoming = (c: Contact) => c.relation === 'incoming' || c.invitation?.incoming;
  const groups = [
    ['Запрошення та заявки', list.filter(incoming)],
    ['Друзі', list.filter(c => c.relation === 'friends' && !incoming(c))],
    ['Надіслані заявки', list.filter(c => c.relation === 'outgoing')],
    ['Заблоковані', list.filter(c => c.relation === 'blocked')],
  ] as const;

  function actions(c: PlayerCard) {
    const { id, relation, invitation } = c;
    if (relation === 'self') return <><p className={styles.hint}>
      {inbox.data?.settings.visibility === 'everyone' ? 'Оформлення видно всім гравцям.' :
        inbox.data?.settings.visibility === 'friends' ? 'Оформлення видно лише друзям.' :
          'Інші бачать тільки псевдонім, звання й рівень.'}
    </p><Button onClick={() => { select(undefined); edit(true); }}>Редагувати картку</Button></>;
    if (confirm) return <>
      <p>{confirm === 'remove' ? 'Видалити гравця з друзів?' : 'Заблокувати гравця? Він не зможе переглядати картку й надсилати заявки.'}</p>
      <Button disabled={busy} variant="danger" onClick={() => send({ type: confirm, id })}>Підтвердити</Button>
      <Button variant="tertiary" onClick={() => setConfirm(undefined)}>Скасувати</Button>
    </>;
    return <>
      {relation === 'none' && <Button disabled={busy} onClick={() => send({ type: 'request', id })}>Додати в друзі</Button>}
      {relation === 'incoming' && <div className={styles.row}>
        <Button disabled={busy} onClick={() => send({ type: 'accept', id })}>Прийняти</Button>
        <Button disabled={busy} variant="secondary" onClick={() => send({ type: 'decline', id })}>Відхилити</Button>
      </div>}
      {relation === 'outgoing' && <Button disabled={busy} variant="secondary" onClick={() => send({ type: 'cancel', id })}>Скасувати заявку</Button>}
      {relation === 'friends' && <>
        {present.includes(id) ? <p className={styles.hint}>Ви вже в одній кімнаті.</p> : invitation?.incoming ? <>
          <Button onClick={() => { close(); navigate('/play/kahoot/join?code=' + invitation.code); }}>Увійти в кімнату {invitation.code}</Button>
          <Button disabled={busy} variant="secondary" onClick={() => send({ type: 'dismiss', id })}>Відхилити запрошення</Button>
        </> : invitation ? <Button disabled={busy} variant="secondary" onClick={() => send({ type: 'revoke', id })}>Відкликати запрошення</Button>
          : code ? <Button disabled={busy} onClick={() => send({ type: 'invite', id, code })}>Запросити в кімнату {code}</Button>
          : <Button onClick={() => { close(); navigate('/play/kahoot/create?invite=' + id); }}>Створити гру з другом</Button>}
        <Button variant="tertiary" onClick={() => setConfirm('remove')}>Видалити з друзів</Button>
      </>}
      <Button variant="tertiary" onClick={() => setConfirm('block')}>Заблокувати</Button>
    </>;
  }

  const title = settings ? 'Моя картка' : selected ? 'Профіль гравця' : ratingOpen ? 'Рейтинг тижня' : 'Друзі';
  return <BottomSheet open onClose={close} title={title}>
    <div className={styles.stack}>
      {settings && inbox.data ? <Settings inbox={inbox.data} submit={send} busy={busy} />
        : selected ? details.isError ? <p role="alert">Профіль недоступний</p> : card ? <>
          <Hero card={card} />{actions(card)}
        </> : <p>Завантажуємо профіль…</p>
        : ratingOpen ? rating.isError ? <Button onClick={() => void rating.refetch()}>Повторити завантаження</Button>
        : rating.data ? <RatingPanel rating={rating.data} submit={send} busy={busy} open={select} />
        : <p>Рахуємо бали…</p>
        : inbox.isError ? <Button onClick={() => void inbox.refetch()}>Повторити завантаження</Button>
        : !inbox.data ? <p>Завантажуємо друзів…</p> : <>
          <Button variant="secondary" onClick={() => select(inbox.data?.id)}>Моя картка · {inbox.data.settings.alias}</Button>
          {ratingsEnabled() && <Button variant="secondary" onClick={() => openRating(true)}>Рейтинг тижня</Button>}
          {groups.map(([label, contacts]) => contacts.length > 0 && <div className={styles.stack} key={label}>
            <h3>{label} · {contacts.length}</h3>
            {contacts.map(c => c.relation === 'blocked'
              ? <Button key={c.id} variant="secondary" disabled={busy} onClick={() => send({ type: 'unblock', id: c.id })}>Розблокувати · {c.alias}</Button>
              : <button key={c.id} className={styles.contact} onClick={() => select(c.id)}>
                <span>{c.alias}</span><small>{c.invitation?.incoming ? 'До гри' : c.relation === 'incoming' ? 'Заявка' : '›'}</small>
              </button>)}
          </div>)}
          {!list.length && <p className={styles.hint}>Торкніться імені гравця у спільній грі або введіть його код. Власний код знайдете в налаштуваннях картки.</p>}
          <label>Код гравця<input className={styles.field} value={input} onChange={e => setInput(e.target.value.trim())} /></label>
          <Button disabled={!/^[a-f0-9-]{36}$/i.test(input)} onClick={() => select(input.toLowerCase())}>Знайти гравця</Button>
        </>}
      {mutation.isError && <p className={styles.error} role="alert">{mutation.error.message}</p>}
      {(selected || settings || ratingOpen) && <Button variant="secondary" onClick={back}>
        {selected && ratingOpen ? 'До рейтингу' : 'До списку друзів'}
      </Button>}
      <Button variant="tertiary" onClick={close}>Закрити</Button>
    </div>
  </BottomSheet>;
}
