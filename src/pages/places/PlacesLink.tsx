/** The way in from «Сьогодні» and «Грати». */
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { cx } from '../../components/ui';
import styles from './Places.module.css';

export function PlacesLink({ className }: { className?: string }) {
  return (
    <Link to="/places" className={cx(styles.row, className)}>
      <span className={styles.icon}><Icon name="sun" size={20} /></span>
      <span className={styles.main}>
        <strong>Щодня</strong>
        <small>Урок дня та ігри з віршами</small>
      </span>
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}
