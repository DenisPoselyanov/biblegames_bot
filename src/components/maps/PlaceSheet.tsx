/** The card of a place (docs/BIBLE_MAPS.md §1, §4.5): what it is, how sure we are, where it is read. */
import type { MapPlaceEntry } from '../../../contracts/schemas/maps';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { Pill } from '../ui/Pill';
import type { BollsTranslation } from '../../lib/bollsConstants';
import { PLACES, placeName, placeText } from './gazetteer';
import styles from './PlaceSheet.module.css';

const CERTAINTY: Record<MapPlaceEntry['certainty'], string> = {
  certain: 'Місце відоме',
  probable: 'Ймовірне місце',
  disputed: 'Місце під питанням',
  unknown: 'Місце невідоме',
};

export function PlaceSheet({
  ids,
  translation,
  onPick,
  onClose,
}: {
  /** One place, or several under one tap to choose from. */
  ids: string[] | null;
  translation: BollsTranslation;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const several = ids !== null && ids.length > 1;
  const id = ids?.length === 1 ? ids[0] : null;
  const place = id ? PLACES[id] : undefined;
  const title = several ? 'Яке місце?' : id ? placeName(id, translation) : '';
  return (
    <BottomSheet open={several || place !== undefined} onClose={onClose} title={title}>
      {several && (
        <div className={styles.choice}>
          {ids.map((near) => (
            <Button key={near} variant="secondary" onClick={() => onPick(near)}>
              {placeName(near, translation)}
            </Button>
          ))}
        </div>
      )}
      {place && (
        <div className={styles.card}>
          <Pill>{CERTAINTY[place.certainty]}</Pill>
          <p>{placeText(place.about, translation)}</p>
          {place.doubt && <p className={styles.doubt}>{placeText(place.doubt, translation)}</p>}
          <dl>
            {place.modern && (
              <>
                <dt>Сьогодні</dt>
                <dd>{place.modern}</dd>
              </>
            )}
            <dt>У Біблії</dt>
            <dd>{place.verses.join('; ')}</dd>
          </dl>
        </div>
      )}
    </BottomSheet>
  );
}
