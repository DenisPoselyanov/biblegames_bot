import { useState } from 'react';
import type { z } from 'zod';
import type { scripturePayload } from '../../../contracts/schemas/lessonBlocks';
import { useAuthSession } from '../../context/AuthSessionContext';
import { usePreferences } from '../../hooks/usePreferences';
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
        Уривок прочитано
      </label>
      {failed && <p role="alert">Не вдалося зберегти позначку на пристрої. Спробуй ще раз.</p>}
    </>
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
      <p className={styles.note}>Можеш прочитати у своїй Біблії. Позначка зберігається на цьому пристрої.</p>
      <ReadingMark key={storageKey} storageKey={storageKey} />
      <details>
        <summary>Короткий переказ</summary>
        <p>{retelling}</p>
      </details>
      {reading.academy && (
        <details>
          <summary>Академія · {reading.academy.term}</summary>
          <p>{reading.academy.detail}</p>
        </details>
      )}
    </section>
  );
}
