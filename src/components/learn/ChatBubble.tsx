import type { ReactNode } from 'react';
import { cx } from '../ui/cx';
import styles from './StoryBlocks.module.css';

/** One message: who says it, the words, and where they are from. */
export function ChatBubble({ from, mine, note, children }: {
  from: string;
  /** The hero of the story speaks from the right, like the reader's own messages. */
  mine?: boolean;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx(styles.message, mine && styles.mine)}>
      <span className={styles.avatar} aria-hidden="true">{from.charAt(0).toLocaleUpperCase('uk')}</span>
      <div className={styles.bubble}>
        <p className={styles.from}>{from}</p>
        <div className={styles.words}>{children}</div>
        {note && <p className={styles.note}>{note}</p>}
      </div>
    </div>
  );
}
