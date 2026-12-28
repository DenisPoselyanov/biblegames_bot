import type { Award } from '../../../contracts/schemas/competition';
import { trophy } from '../../../design/profile-kit/runtime.mjs';
import { cx } from '../../components/ui';
import { svg } from './svg';
import styles from './AwardShelf.module.css';

export function awardImage({ id, motif }: Pick<Award, 'id' | 'motif'>) {
  const [kind, , level] = id.split('-');
  return svg(trophy(motif, kind === 'series' ? { series: Number(level) } : { place: Number(level) }));
}

/** Medals with a short name. With `toggle` each one is a choice for the player card. */
export function AwardShelf({ awards, label, chosen, toggle, full, busy, locked = [] }: {
  awards: Award[]; label: string; chosen?: string[]; toggle?: (id: string) => void;
  full?: boolean; busy?: boolean; locked?: { motif: string; name: string }[];
}) {
  return <ul className={styles.shelf} aria-label={label}>
    {awards.map(a => {
      // "Кубок учня · Золото" reads as two short lines.
      const [name, rank] = a.title.split(' · ');
      const times = a.detail.startsWith('×') && a.detail !== '×1' ? ' ' + a.detail : '';
      const shown = chosen?.includes(a.id) ?? false;
      const content = <>
        <img src={awardImage(a)} alt="" />
        <span className={styles.name}>{name}</span>
        <span className={styles.rank}>{rank}{times}</span>
      </>;
      return <li key={a.id}>
        {toggle
          ? <button type="button" className={cx(styles.item, styles.choice)} aria-pressed={shown}
              disabled={busy || (!shown && full)} onClick={() => toggle(a.id)}>{content}</button>
          : <div className={styles.item}>{content}</div>}
      </li>;
    })}
    {locked.map(item => <li key={item.motif}>
      <div className={cx(styles.item, styles.locked)}>
        <img src={svg(trophy(item.motif))} alt="" />
        <span className={styles.name}>{item.name}</span>
        <span className={styles.rank}>Ще попереду</span>
      </div>
    </li>)}
  </ul>;
}
