import { useState } from 'react';
import type { FriendAction } from '../../../contracts/api/friends';
import {
  awardsFrom, honorsFrom, nominationIds, nominations, SHOWCASE_SIZE,
  type Nomination, type RatingView,
} from '../../../contracts/schemas/competition';
import { coin, trophy } from '../../../design/profile-kit/runtime.mjs';
import { Button, Pill, ProgressBar } from '../../components/ui';
import { AwardShelf } from './AwardShelf';
import { placeOf } from './standing';
import { svg } from './svg';
import styles from './RatingPanel.module.css';

export default function RatingPanel({ rating, submit, busy, open }: {
  rating: RatingView; submit: (action: FriendAction) => void; busy: boolean; open: (id: string) => void;
}) {
  const [category, setCategory] = useState<Nomination>('total');
  const { title, max, rule, motif } = nominations[category];
  const rows = [...rating.rows].sort((a, b) => b.scores[category] - a.scores[category]);
  const me = rows.find(row => row.self);
  const mine = me?.scores[category] ?? 0;
  const leader = rows[0]?.scores[category] || 1;
  const daysLeft = Math.max(1, Math.ceil((rating.endsAt - Date.now()) / 86_400_000));
  const awards = awardsFrom(rating.trophies);
  const honors = honorsFrom(rating.trophies);
  const locked = nominationIds
    .filter(id => !rating.trophies.some(t => t.category === id))
    .map(id => ({ motif: nominations[id].motif, name: nominations[id].cup }));
  const save = (chosen: string[], honor: string | null) => submit({ type: 'showcase', awards: chosen, honor });

  return <>
    <div className={styles.picker} role="group" aria-label="Номінація">
      {nominationIds.map(id => <button key={id} type="button" className={styles.tile}
        aria-pressed={id === category} onClick={e => {
          setCategory(id);
          e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }}>
        <img src={svg(trophy(nominations[id].motif, { ribbon: false }))} alt="" />
        {id === 'total' ? 'Загалом' : nominations[id].title}
      </button>)}
    </div>

    <section className={styles.standing} aria-label={title}>
      <img className={styles.emblem} src={svg(trophy(motif))} alt="" />
      <div className={styles.summary}>
        <h3>{title}</h3>
        <p>{rule}</p>
      </div>
      {rating.compete ? <div className={styles.progress}>
        <p className={styles.score}><strong>{mine}</strong> з {max}
          <Pill tone="accent">{daysLeft === 1 ? 'Останній день' : `Днів: ${daysLeft}`}</Pill></p>
        <ProgressBar value={100 * mine / max} />
      </div> : <div className={styles.progress}>
        <p>Увімкніть участь, щоб бали рахувались і друзі бачили вас у таблиці. Враховуються дії після ввімкнення.</p>
        <Button fullWidth disabled={busy} onClick={() => submit({ type: 'compete', on: true })}>Брати участь</Button>
      </div>}
    </section>

    {rows.length > 0 && <ol className={styles.ranking}>
      {rows.map(row => {
        const points = row.scores[category];
        const place = points ? placeOf(rows.map(r => r.scores[category]), points) : 0;
        return <li key={row.id}>
          <button type="button" className={styles.row} aria-current={row.self || undefined} onClick={() => open(row.id)}>
            {place >= 1 && place <= 3
              ? <img className={styles.place} src={svg(coin(place))} alt={`Місце ${place}`} />
              : <span className={styles.place}>{place || '–'}</span>}
            <span className={styles.player}>
              <span>{row.alias}{row.self && <Pill>ви</Pill>}</span>
              <span className={styles.bar} aria-hidden="true"><span style={{ width: `${100 * points / leader}%` }} /></span>
            </span>
            <strong>{points}</strong>
          </button>
        </li>;
      })}
    </ol>}
    {rows.every(row => row.self) && <p className={styles.hint}>Тут з’являться друзі, які теж увімкнули участь.</p>}
    <p className={styles.hint}>Кубок тижня видається, коли в номінації мають бали щонайменше троє з вашого кола.</p>

    <h3 className={styles.heading}>Мої нагороди</h3>
    <p className={styles.hint}>{awards.length
      ? `Виберіть до ${SHOWCASE_SIZE} для картки. Видимість задається в «Моїй картці».`
      : 'Перші нагороди з’являться після завершення тижня.'}</p>
    <AwardShelf label="Мої нагороди" awards={awards} locked={locked} busy={busy}
      chosen={rating.showcase} full={rating.showcase.length >= SHOWCASE_SIZE}
      toggle={id => save(rating.showcase.includes(id)
        ? rating.showcase.filter(x => x !== id) : [...rating.showcase, id], rating.honor)} />

    {honors.length > 0 && <label className={styles.honor}>Титул на картці
      <select disabled={busy} value={rating.honor ?? ''} onChange={e => save(rating.showcase, e.target.value || null)}>
        <option value="">Без титулу</option>
        {honors.map(name => <option key={name} value={name}>{name}</option>)}
      </select>
    </label>}

    {rating.compete && <Button variant="tertiary" disabled={busy}
      onClick={() => submit({ type: 'compete', on: false })}>Припинити участь</Button>}
  </>;
}
