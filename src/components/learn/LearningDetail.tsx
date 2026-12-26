import type { ReactNode } from 'react';
import { ContentCard, CoverArt, IconButton, ListRow } from '../ui';
import styles from './LearningDetail.module.css';

interface LearningItem {
  id: string;
  title: string;
  description?: string | null;
}

interface LearningHeaderProps {
  item: LearningItem;
  planId: string;
  onBack: () => void;
  children: ReactNode;
}

export function LearningHeader({ item, planId, onBack, children }: LearningHeaderProps) {
  return (
    <header className={styles.header}>
      <CoverArt seed={planId} className={styles.banner} />
      <IconButton icon="back" label="Назад" className={styles.back} onClick={onBack} />
      <div className={styles.details}>
        <div className={styles.meta}>{children}</div>
        <h1>{item.title}</h1>
        {item.description && <p>{item.description}</p>}
      </div>
    </header>
  );
}

interface LearningListProps<T extends LearningItem> {
  items: readonly T[];
  onSelect: (item: T) => void;
}

export function LearningList<T extends LearningItem>({ items, onSelect }: LearningListProps<T>) {
  return (
    <ContentCard className={styles.list}>
      {items.map((item, index) => (
        <ListRow
          key={item.id}
          leading={index + 1}
          title={item.title}
          subtitle={item.description ?? undefined}
          onClick={() => onSelect(item)}
          navigates
        />
      ))}
    </ContentCard>
  );
}
