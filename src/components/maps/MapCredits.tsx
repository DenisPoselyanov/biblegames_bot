import credits from '../../../data/maps/credits.json';
import styles from './MapCredits.module.css';

export function MapCredits() {
  return (
    <details className={styles.credits}>
      <summary>{credits.heading}</summary>
      {credits.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </details>
  );
}
