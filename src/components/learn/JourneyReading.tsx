import { useState } from 'react';
import type { z } from 'zod';
import type { scripturePayload } from '../../../contracts/schemas/lessonBlocks';
import { useAuthSession } from '../../context/AuthSessionContext';
import { usePreferences } from '../../hooks/usePreferences';
import { Icon } from '../Icon';
import { ScripturePanel } from '../ScripturePanel';
import { Button } from '../ui/Button';
import styles from './JourneyReading.module.css';

type Reading = NonNullable<z.infer<typeof scripturePayload>['reading']>;

function ReadingMark({ storageKey }: { storageKey: string }) {
  const [marked, setMarked] = useState(() => {
    try { return localStorage.getItem(storageKey) === '1'; } catch { return false; }
  });
  const [failed, setFailed] = useState(false);
  function toggle() {
    try {
      if (marked) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, '1');
      setMarked(!marked);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <label className={styles.mark}>
        <input type="checkbox" checked={marked} onChange={toggle} />
        <span>
          <span className={styles.markTitle}>Уривок прочитано</span>
          <span className={styles.markHint}>
            {marked ? 'Позначено на цьому пристрої' : 'Можна читати й у своїй Біблії'}
          </span>
        </span>
      </label>
      {failed && <p role="alert">Не вдалося зберегти позначку на пристрої. Спробуй ще раз.</p>}
    </>
  );
}

function Disclosure({ icon, title, hint, children }: {
  icon: 'book-open' | 'sparkles'; title: string; hint: string; children: string;
}) {
  return (
    <details>
      <summary>
        <span className={styles.rowIcon}><Icon name={icon} size={18} /></span>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{title}</span>
          <span className={styles.rowHint}>{hint}</span>
        </span>
        <Icon name="chevron-down" size={18} className={styles.chevron} />
      </summary>
      <p>{children}</p>
    </details>
  );
}

export function JourneyReading({ reference, reading, retelling }: {
  reference: string; reading: Reading; retelling: string;
}) {
  const { userId } = useAuthSession();
  const { bibleTranslation } = usePreferences();
  const passage = reading.references?.[bibleTranslation] ?? reference;
  const [open, setOpen] = useState(false);
  const storageKey = JSON.stringify(['journey-reading-v1', userId, reference]);
  return (
    <section className={styles.reading} aria-label="Читання Біблії">
      <p>{reading.prompt}</p>
      <Button variant="secondary" fullWidth aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Згорнути текст' : 'Читати тут'} · {passage}
      </Button>
      {open && <ScripturePanel reference={passage} translation={bibleTranslation} />}
      <ReadingMark key={storageKey} storageKey={storageKey} />
      <div className={styles.more}>
        <Disclosure icon="book-open" title="Короткий переказ" hint="Суть уривка кількома реченнями">
          {retelling}
        </Disclosure>
        {reading.academy && (
          <Disclosure icon="sparkles" title={reading.academy.term} hint="Академія: заглибитися в текст">
            {reading.academy.detail}
          </Disclosure>
        )}
      </div>
    </section>
  );
}
