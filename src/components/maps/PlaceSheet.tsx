/** The card of a place (docs/BIBLE_MAPS.md §1, §4.5): what it is, how sure we are, where it is read. */
import type { MapPlaceEntry } from '../../../contracts/schemas/maps';
import { BottomSheet } from '../ui/BottomSheet';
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
  id,
  translation,
  onClose,
}: {
  id: string | null;
  translation: BollsTranslation;
  onClose: () => void;
}) {
  const place = id ? PLACES[id] : undefined;
  const name = id ? placeName(id, translation) : '';
  return (
    <BottomSheet open={place !== undefined} onClose={onClose} title={name}>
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
