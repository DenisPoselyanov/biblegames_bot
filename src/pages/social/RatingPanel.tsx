import { useState } from 'react';
import type { FriendAction } from '../../../contracts/api/friends';
import {
  awardsFrom, honorsFrom, nominationIds, nominations, SHOWCASE_SIZE,
  type Nomination, type RatingView,
} from '../../../contracts/schemas/competition';
import { art } from '../../../design/profile-kit/runtime.mjs';
import { Button } from '../../components/ui';
import styles from './FriendPanel.module.css';

const svg = (markup: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);

export default function RatingPanel({ rating, submit, busy, open }: {
  rating: RatingView; submit: (action: FriendAction) => void; busy: boolean; open: (id: string) => void;
}) {
  const [category, setCategory] = useState<Nomination>('total');
  const { max, rule } = nominations[category];
  const rows = [...rating.rows].sort((a, b) => b.scores[category] - a.scores[category]);
  // Equal points share a place.
  const placeOf = (points: number) => 1 + rows.filter(r => r.scores[category] > points).length;
  const daysLeft = Math.max(1, Math.ceil((rating.endsAt - Date.now()) / 86_400_000));
  const awards = awardsFrom(rating.trophies);
  const honors = honorsFrom(rating.trophies);
  const save = (chosen: string[], honor: string | null) => submit({ type: 'showcase', awards: chosen, honor });

  return <>
    <div className={styles.chips} role="group" aria-label="Номінація">
      {nominationIds.map(id => <button key={id} type="button" className={styles.chip}
        aria-pressed={id === category} onClick={() => setCategory(id)}>{nominations[id].title}</button>)}
    </div>
    <p className={styles.hint}>{rule}. Максимум за тиждень: {max}. До підсумків днів: {daysLeft}.</p>

    {!rating.compete && <>
      <p>Увімкніть участь, щоб ваші бали рахувались і друзі бачили вас у таблиці. Враховуються дії після ввімкнення.</p>
      <Button disabled={busy} onClick={() => submit({ type: 'compete', on: true })}>Брати участь</Button>
    </>}

    {rows.length > 0 && <ol className={styles.ranking}>
      {rows.map(row => <li key={row.id}>
        <button type="button" className={styles.contact} aria-current={row.self || undefined} onClick={() => open(row.id)}>
          <span><b>{row.scores[category] ? placeOf(row.scores[category]) : '–'}</b> {row.alias}{row.self ? ' · ви' : ''}</span>
          <strong>{row.scores[category]}</strong>
        </button>
      </li>)}
    </ol>}
    {rows.every(row => row.self) && <p className={styles.hint}>Тут з’являться друзі, які теж увімкнули участь.</p>}
    <p className={styles.hint}>Кубок тижня видається, коли в номінації мають бали щонайменше троє з вашого кола.</p>

    <h3>Мої нагороди</h3>
    {awards.length === 0 ? <p className={styles.hint}>Нагород ще немає. Перші з’являться після завершення тижня.</p> : <>
      <p className={styles.hint}>Виберіть до {SHOWCASE_SIZE} для картки. Видимість задається в «Моїй картці».</p>
      <ul className={styles.shelf}>
        {awards.map(a => {
          const shown = rating.showcase.includes(a.id);
          return <li key={a.id}>
            <button type="button" className={styles.award} aria-pressed={shown}
              disabled={busy || (!shown && rating.showcase.length >= SHOWCASE_SIZE)}
              onClick={() => save(shown ? rating.showcase.filter(id => id !== a.id) : [...rating.showcase, a.id], rating.honor)}>
              <img src={svg(art.badge(a.motif))} alt="" />
              <span>{a.title}</span><small>{shown ? 'На картці · ' : ''}{a.detail}</small>
            </button>
          </li>;
        })}
      </ul>
    </>}
    {honors.length > 0 && <label>Титул на картці
      <select className={styles.field} disabled={busy} value={rating.honor ?? ''}
        onChange={e => save(rating.showcase, e.target.value || null)}>
        <option value="">Без титулу</option>
        {honors.map(title => <option key={title} value={title}>{title}</option>)}
      </select>
    </label>}

    {rating.compete && <Button variant="tertiary" disabled={busy}
      onClick={() => submit({ type: 'compete', on: false })}>Припинити участь</Button>}
  </>;
}
