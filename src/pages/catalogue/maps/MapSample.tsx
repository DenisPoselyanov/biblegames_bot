/**
 * Sample of the Bible maps (docs/BIBLE_MAPS.md stage 1), behind `lessonCatalogue`.
 * The theme switch is for looking only: leaving the page restores the player's theme.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapCredits } from '../../../components/maps/MapCredits';
import { MapLegend } from '../../../components/maps/MapLegend';
import { MapView, type MapTone } from '../../../components/maps/MapView';
import { AppPage, PageHeader, SegmentedControl } from '../../../components/ui';
import { resolveDefaultCosmeticThemeId } from '../../../data/cosmetics';
import { applyCosmeticThemeById } from '../../../lib/cosmeticTheme';
import { usePlayerProfileStore } from '../../../stores/playerProfileStore';
import { SAMPLE_MAPS } from './sampleMaps';
import styles from './MapSample.module.css';

export function MapSample() {
  const navigate = useNavigate();
  const activeTheme = usePlayerProfileStore((s) => s.profile?.activeTheme) || resolveDefaultCosmeticThemeId();
  const [tone, setTone] = useState<MapTone>(() =>
    document.documentElement.style.colorScheme === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    applyCosmeticThemeById(tone === 'light' ? 'aurora-light' : 'aurora');
    return () => applyCosmeticThemeById(activeTheme);
  }, [tone, activeTheme]);

  return (
    <AppPage>
      <PageHeader kicker="Зразок" title="Біблійні карти" onBack={() => navigate('/learn/catalogue')} />
      <SegmentedControl
        label="Тема"
        value={tone}
        onChange={setTone}
        options={[
          { value: 'light', label: 'Світла' },
          { value: 'dark', label: 'Темна' },
        ]}
      />
      {SAMPLE_MAPS.map((map) => (
        <section key={map.id} className={styles.card}>
          <h2 className={styles.title}>{map.title}</h2>
          <p className={styles.description}>{map.description}</p>
          <MapView scene={map.scene} tone={tone} />
          <MapLegend routes={map.scene.routes} tone={tone} />
          {map.notes.map((note) => (
            <p key={note} className={styles.note}>
              {note}
            </p>
          ))}
        </section>
      ))}
      <MapCredits />
    </AppPage>
  );
}
