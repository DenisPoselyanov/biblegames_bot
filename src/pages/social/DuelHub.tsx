import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { DuelSummary, DuelTally } from '../../../contracts/api/duels';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Button, ListRow, Pill, SectionHeader } from '../../components/ui';
import { THEMES } from '../../data/themes';
import { timeLeft } from './standing';
import { useFriends } from './useFriends';
import { themeTitle, useDuelAction, useDuels } from './useDuels';
import styles from './Duel.module.css';

const stateLabel: Record<DuelSummary['state'], string> = {
  play: 'Ваша черга', wait: 'Чекаємо друга', won: 'Перемога', lost: 'Друг попереду', draw: 'Нічия', expired: 'Час вийшов',
};

const tallyText = (t?: DuelTally) => t && t.won + t.lost + t.drawn > 0 ? `Рахунок ${t.won}:${t.lost}` : 'Ще не грали';

function NewDuel({ tallies }: { tallies: DuelTally[] }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: inbox } = useFriends();
  const start = useDuelAction();
  const friends = inbox?.contacts.filter(c => c.relation === 'friends') ?? [];
  const [picked, pick] = useState(params.get('with') ?? '');
  const [theme, setTheme] = useState(params.get('theme') ?? '');
  const rival = friends.find(f => f.id === picked) ?? friends[0];
  if (!inbox) return null;
  if (!rival) return <EmptyState icon="users" title="Спершу додайте друга"
    description="Дуель грають двоє. Надішліть другові посилання-запрошення з профілю."
    action={<Button onClick={() => navigate('/profile')}>До профілю</Button>} />;
  return <section className={styles.card} aria-label="Нова дуель">
    <h2>Викликати друга</h2>
    <p className={styles.note}>10 питань, однакових для обох. Ви граєте першим, друг має 48 годин.</p>
    <label>Друг
      <select value={rival.id} onChange={e => pick(e.target.value)}>
        {friends.map(f => <option key={f.id} value={f.id}>{f.alias}</option>)}
      </select>
    </label>
    <p className={styles.note}>{tallyText(tallies.find(t => t.rivalId === rival.id))}</p>
    <label>Питання
      <select value={theme} onChange={e => setTheme(e.target.value)}>
        <option value="">Випадкові</option>
        {THEMES.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
      </select>
    </label>
    {start.isError && <p role="alert">{start.error.message}</p>}
    <Button fullWidth disabled={start.isPending} onClick={() => start.mutate(
      { type: 'start', rivalId: rival.id, themeId: theme || null },
      { onSuccess: duel => { if ('questions' in duel) navigate('/social/challenges/' + duel.id); } },
    )}>Почати дуель</Button>
  </section>;
}

/** «Виклики» with duels switched on: whose turn it is, a new duel, recent results. */
export default function DuelHub() {
  const navigate = useNavigate();
  const { data, isError, refetch } = useDuels();
  if (isError) return <Button variant="secondary" onClick={() => void refetch()}>Повторити завантаження</Button>;
  if (!data) return <p>Завантажуємо дуелі…</p>;
  const groups = [
    ['Ваша черга', data.duels.filter(d => d.state === 'play')],
    ['Чекаємо друга', data.duels.filter(d => d.state === 'wait')],
    ['Зіграні', data.duels.filter(d => !['play', 'wait'].includes(d.state))],
  ] as const;
  const [turn, ...rest] = groups.map(([label, duels]) => duels.length > 0 && <section key={label}>
    <SectionHeader title={label} />
    <div className={styles.rows}>
      {duels.map(d => <ListRow key={d.id} leading={<Icon name="challenge" size={20} />} title={d.alias}
        subtitle={themeTitle(d.themeId) + (['play', 'wait'].includes(d.state) && d.expires ? ' · ' + timeLeft(d.expires) : '')}
        trailing={<Pill tone={d.state === 'play' || d.state === 'won' ? 'accent' : 'neutral'}>
          {d.rivalScore !== null ? `${d.score}:${d.rivalScore}` : d.state === 'play' ? 'Грати' : stateLabel[d.state]}
        </Pill>} navigates onClick={() => navigate('/social/challenges/' + d.id)} />)}
    </div>
  </section>);
  return <div className={styles.stack}>{turn}<NewDuel tallies={data.tallies} />{rest}</div>;
}
