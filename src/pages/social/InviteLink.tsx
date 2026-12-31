import type { FriendAction, InviteLink as Link } from '../../../contracts/api/friends';
import { Button } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { qrMatrix } from '../../lib/qr';
import { buildFriendLink, shareText } from '../../lib/telegram';
import styles from './FriendPanel.module.css';

const day = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function Qr({ text }: { text: string }) {
  const rows = qrMatrix(text);
  if (!rows) return null;
  // Four light modules around the code are part of the standard.
  const size = rows.length + 8;
  const path = rows.flatMap((row, y) => row.map((dark, x) => dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('');
  return <svg className={styles.qr} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR-код запрошення" shapeRendering="crispEdges">
    <path d={path} />
  </svg>;
}

export function InviteLink({ link, submit, busy }: {
  link?: Link | null; submit: (action: FriendAction) => void; busy: boolean;
}) {
  const { showToast } = useToast();
  // Read once per render: the sheet is short-lived and the server checks again.
  // eslint-disable-next-line react-hooks/purity
  const active = link && link.expires > Date.now() ? link : null;
  if (!active) return <>
    <p>Створіть посилання й надішліть його тим, кого хочете додати. Воно діє 7 днів, а кожну заявку підтверджуєте ви.</p>
    <p className={styles.hint}>Кожен, хто відкриє посилання, побачить ваш псевдонім, ім’я з Telegram, рівень, звання, оформлення й відзнаки. Username та номер акаунта не показуємо.</p>
    <Button disabled={busy} onClick={() => submit({ type: 'link' })}>Створити посилання</Button>
  </>;
  const url = buildFriendLink(active.code);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Посилання скопійовано', 'success');
    } catch { showToast('Виділіть посилання й скопіюйте вручну', 'info'); }
  }
  return <>
    <Qr text={url} />
    <p className={styles.code}>{url}</p>
    <p className={styles.hint}>Діє до {day.format(active.expires)}. Хто відкриє, побачить вашу картку та ім’я «{active.name}» з Telegram.</p>
    <Button onClick={() => shareText('Додай мене в друзі в Bible Games', url)}>Надіслати в Telegram</Button>
    <div className={styles.row}>
      <Button variant="secondary" onClick={copy}>Скопіювати</Button>
      <Button variant="tertiary" disabled={busy} onClick={() => submit({ type: 'unlink' })}>Скасувати посилання</Button>
    </div>
  </>;
}
