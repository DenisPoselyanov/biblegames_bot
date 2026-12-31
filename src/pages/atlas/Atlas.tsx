/** «Атлас»: fourteen periods, their maps step by step, and a search for a place. */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { MapBlock } from '../../components/maps/MapBlock';
import { placeName, placeText, PLACES } from '../../components/maps/gazetteer';
import { PlaceSheet } from '../../components/maps/PlaceSheet';
import { AppPage, Button, ContentCard, ListRow, PageHeader, SearchField } from '../../components/ui';
import { usePreferences } from '../../hooks/usePreferences';
import { plural } from '../studio/lib/plural';
import { ATLAS, findPlaces } from './periods';
import styles from './Atlas.module.css';

export function Atlas() {
  const navigate = useNavigate();
  const { bibleTranslation } = usePreferences();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string[] | null>(null);

  const period = ATLAS.find((p) => p.id === params.get('period'));
  const at = Number(params.get('map') ?? 0) - 1;
  const map = period?.maps[at];

  if (period && map) {
    const next = period.maps[at + 1];
    return (
      <AppPage className={styles.page}>
        <PageHeader title={map.title} description={`${period.title} · ${period.years}`} onBack={() => setParams({ period: period.id }, { replace: true })} />
        {/* A new map starts from its first step. */}
        <MapBlock key={`${period.id}-${at}`} payload={map.payload} />
        <Button
          variant="secondary"
          fullWidth
          onClick={() => {
            setParams(next ? { period: period.id, map: String(at + 2) } : { period: period.id }, { replace: true });
            window.scrollTo(0, 0);
          }}
        >
          {next ? `Далі: ${next.title}` : 'До карт періоду'}
        </Button>
      </AppPage>
    );
  }

  if (period) {
    return (
      <AppPage className={styles.page}>
        <PageHeader title={period.title} description={period.years} onBack={() => setParams({}, { replace: true })} />
        <ContentCard flush>
          {period.maps.map((m, i) => (
            <ListRow key={m.title} title={m.title} subtitle={m.about} navigates onClick={() => setParams({ period: period.id, map: String(i + 1) })} />
          ))}
        </ContentCard>
        {period.note && <p className={styles.note}>{placeText(period.note, bibleTranslation)}</p>}
      </AppPage>
    );
  }

  const searching = query.trim().length >= 2;
  const found = findPlaces(query);
  return (
    <AppPage className={styles.page}>
      <PageHeader title="Атлас" description="Біблійні події на карті, від Буття до Об’явлення" onBack={() => navigate('/learn')} />
      <SearchField value={query} onChange={setQuery} placeholder="Знайти місце" />
      {!searching ? (
        <ContentCard flush>
          {ATLAS.map((p) => (
            <ListRow
              key={p.id}
              leading={<span className={styles.order}>{p.order}</span>}
              title={p.title}
              subtitle={`${p.years} · ${p.maps.length} ${plural(p.maps.length, 'карта', 'карти', 'карт')}`}
              navigates
              onClick={() => setParams({ period: p.id })}
            />
          ))}
        </ContentCard>
      ) : found.length === 0 ? (
        <EmptyState icon="search" title="Такого місця немає" description="Спробуй назву з іншого перекладу або лише її початок." />
      ) : (
        <ContentCard flush>
          {found.map((id) => (
            <ListRow key={id} title={placeName(id, bibleTranslation)} subtitle={placeText(PLACES[id].about, bibleTranslation)} navigates onClick={() => setOpen([id])} />
          ))}
        </ContentCard>
      )}
      <PlaceSheet ids={open} translation={bibleTranslation} onPick={(id) => setOpen([id])} onClose={() => setOpen(null)} />
    </AppPage>
  );
}
