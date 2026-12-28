/**
 * Hidden component catalogue (flag `lessonCatalogue`): every lesson block with a
 * live preview, «Спробувати» in the real player, and «Мій урок» — a selection
 * kept on this device and walked in the same player. No server calls.
 * The open preview lives in the URL, so Back returns to the catalogue.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LessonBlockRenderer } from '../../components/learn/LessonBlockRenderer';
import { AppPage, Button, IconButton, SearchField, SegmentedControl, cx } from '../../components/ui';
import { LessonSectionsReader } from '../learn/LessonSectionsReader';
import { CaseFormat } from './CaseFormat';
import { ChatFormat } from './ChatFormat';
import { JourneyFormat, ReadingFormat } from './LessonFormats';
import { StoriesFormat } from './StoriesFormat';
import {
  CATEGORIES,
  ENTRIES,
  filterEntries,
  loadSelection,
  moveKey,
  previewLesson,
  saveSelection,
  type CatalogueEntry,
  type CategoryKey,
} from './catalogue';
import styles from './LessonCatalogue.module.css';

type Tab = 'catalogue' | 'mine';
type Format = 'story' | 'chat' | 'cards' | 'case' | 'reading' | 'journey';

const FORMATS: Array<{ value: Format; label: string; about: string }> = [
  { value: 'story', label: 'Оповідь', about: 'Один крок на екрані, як у справжньому уроці.' },
  { value: 'chat', label: 'Листування', about: 'Урок як чат: репліки з’являються по одній.' },
  { value: 'cards', label: 'Картки', about: 'Одна думка на екран, гортати як сторіс.' },
  { value: 'case', label: 'Розслідування', about: 'Спершу запитання, потім докази й відповідь.' },
  { value: 'reading', label: 'Читання', about: 'Суцільна сторінка з нотаткою наприкінці.' },
  { value: 'journey', label: 'Подорож', about: 'Зупинки на шляху, кожна відкривається окремо.' },
];

export function LessonCatalogue() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryKey | 'all'>('all');
  const [selection, setSelection] = useState(loadSelection);

  const tab: Tab = params.get('tab') === 'mine' ? 'mine' : 'catalogue';
  const trying = ENTRIES.find((e) => e.key === params.get('try'));
  const format = FORMATS.find((f) => f.value === params.get('play'));
  const playing = Boolean(format) && selection.length > 0;
  const [chosen, setChosen] = useState<Format>('story');

  // The player replaces the list in the same window, so remember where the reader was.
  const listScroll = useRef(0);
  const inPlayer = Boolean(trying) || playing;
  useLayoutEffect(() => {
    if (!inPlayer) window.scrollTo({ top: listScroll.current, behavior: 'instant' });
  }, [inPlayer]);

  function update(next: string[]) {
    setSelection(next);
    saveSelection(next);
  }

  function toggle(key: string) {
    update(selection.includes(key) ? selection.filter((k) => k !== key) : [...selection, key]);
  }

  const open = (name: 'try' | 'play', value: string) => {
    listScroll.current = window.scrollY;
    setParams((current) => ({ ...Object.fromEntries(current), [name]: value }));
  };
  const close = () => setParams(tab === 'mine' ? { tab } : {}, { replace: true });

  if (inPlayer) {
    const { lesson, session } = trying
      ? previewLesson(trying.name, [trying.key])
      : previewLesson('Мій урок', selection);
    if (!trying && format?.value === 'chat') return <ChatFormat lesson={lesson} onExit={close} />;
    if (!trying && format?.value === 'cards') return <StoriesFormat lesson={lesson} onExit={close} />;
    if (!trying && format?.value === 'case') return <CaseFormat lesson={lesson} onExit={close} />;
    if (!trying && format?.value === 'reading') return <ReadingFormat lesson={lesson} onExit={close} />;
    if (!trying && format?.value === 'journey') return <JourneyFormat lesson={lesson} onExit={close} />;
    return (
      <LessonSectionsReader
        key={trying?.key ?? 'mine'}
        lesson={lesson}
        session={session}
        userId=""
        onPositionChange={() => undefined}
        onCompleted={() => undefined}
        local={{ onExit: close }}
      />
    );
  }

  const found = filterEntries(query, category);

  return (
    <AppPage noBottomNav className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>{tab === 'mine' ? 'Мій урок' : 'Каталог блоків'}</h1>
        <SegmentedControl<Tab>
          label="Розділ"
          value={tab}
          onChange={(value) => setParams(value === 'mine' ? { tab: value } : {}, { replace: true })}
          options={[
            { value: 'catalogue', label: 'Каталог' },
            { value: 'mine', label: `Мій урок · ${selection.length}` },
          ]}
        />
      </header>

      {tab === 'catalogue' ? (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Знайти блок" label="Знайти блок" />
          <div className={styles.filters} role="group" aria-label="Категорія">
            {[{ key: 'all' as const, label: 'Усі' }, ...CATEGORIES].map((c) => (
              <button
                key={c.key}
                type="button"
                className={cx(styles.chip, category === c.key && styles.chipOn)}
                aria-pressed={category === c.key}
                onClick={() => setCategory(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {found.length === 0 ? (
            <p className={styles.empty} role="status">Нічого не знайдено. Зміни запит або категорію.</p>
          ) : (
            <ul className={styles.grid}>
              {found.map((entry) => (
                <Card
                  key={entry.key}
                  entry={entry}
                  added={selection.includes(entry.key)}
                  onTry={() => open('try', entry.key)}
                  onToggle={() => toggle(entry.key)}
                />
              ))}
            </ul>
          )}
        </>
      ) : selection.length === 0 ? (
        <div className={styles.empty}>
          <p>Тут поки порожньо. Додай блоки з каталогу або візьми весь набір і прибери зайве.</p>
          <Button fullWidth onClick={() => setParams({}, { replace: true })}>До каталогу</Button>
          <Button fullWidth variant="secondary" onClick={() => update(ENTRIES.map((e) => e.key))}>
            Взяти весь набір
          </Button>
        </div>
      ) : (
        <>
          <ol className={styles.list}>
            {selection.map((key, i) => {
              const entry = ENTRIES.find((e) => e.key === key)!;
              return (
                <li key={key} className={styles.row}>
                  <span className={styles.rowName}>
                    <span className={styles.rowNumber}>{i + 1}</span>
                    {entry.name}
                  </span>
                  <IconButton icon="chevron-down" label={`Вище: ${entry.name}`} className={styles.up}
                    disabled={i === 0} onClick={() => update(moveKey(selection, key, -1))} />
                  <IconButton icon="chevron-down" label={`Нижче: ${entry.name}`}
                    disabled={i === selection.length - 1} onClick={() => update(moveKey(selection, key, 1))} />
                  <IconButton icon="close" label={`Прибрати: ${entry.name}`} onClick={() => toggle(key)} />
                </li>
              );
            })}
          </ol>
          <Button variant="tertiary" onClick={() => update([])}>Очистити урок</Button>
          <div className={styles.action}>
            <div className={styles.formats} role="radiogroup" aria-label="Формат уроку">
              {FORMATS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={chosen === f.value}
                  className={cx(styles.chip, chosen === f.value && styles.chipOn)}
                  onClick={() => setChosen(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <p className={styles.formatAbout}>{FORMATS.find((f) => f.value === chosen)!.about}</p>
            <Button fullWidth size="lg" onClick={() => open('play', chosen)}>Пройти урок</Button>
          </div>
        </>
      )}
    </AppPage>
  );
}

function Card({ entry, added, onTry, onToggle }: {
  entry: CatalogueEntry;
  added: boolean;
  onTry: () => void;
  onToggle: () => void;
}) {
  const block = previewLesson(entry.name, [entry.key]).lesson.blocks[0];
  return (
    <li className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardName}>{entry.name}</h2>
        <p className={styles.cardAbout}>{entry.about}</p>
      </div>
      {/* A picture of the block: not focusable, not clickable. «Спробувати» opens it for real. */}
      <div className={styles.preview} inert aria-hidden="true">
        <LessonBlockRenderer block={block} richBlocks />
      </div>
      <div className={styles.cardActions}>
        <Button variant="secondary" onClick={onTry} aria-label={`Спробувати: ${entry.name}`}>Спробувати</Button>
        <Button
          variant={added ? 'tertiary' : 'primary'}
          onClick={onToggle}
          aria-pressed={added}
          aria-label={added ? `Прибрати з уроку: ${entry.name}` : `Додати в урок: ${entry.name}`}
        >
          {added ? 'Прибрати' : 'Додати'}
        </Button>
      </div>
    </li>
  );
}
