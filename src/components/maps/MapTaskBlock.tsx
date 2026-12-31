/**
 * The `map_task` lesson block (docs/BIBLE_MAPS.md §4.6): find a place, lay a
 * journey, or tell what happened at a marked spot. Nothing on the map gives the
 * answer away until it is given. With the `lessonMaps` flag off, or when the
 * sheet does not load, the same task is answered from a list.
 */
import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import type { mapTaskPayload } from '../../../contracts/schemas/lessonBlocks';
import { usePreferences } from '../../hooks/usePreferences';
import { isFeatureEnabled } from '../../lib/flags';
import type { LonLat } from '../../lib/maps/projection';
import { Kicker, LessonVerdict } from '../learn/InteractiveBlocks';
import { useBlockState } from '../learn/lessonAnswersContext';
import { seededShuffle } from '../learn/interactiveBlockUtils';
import { useOptionalMotionCapabilities } from '../motion/MotionProvider';
import { plural } from '../../pages/studio/lib/plural';
import { AnswerOption } from '../ui/AnswerOption';
import { Button } from '../ui/Button';
import { buildScene, PLACES, placeName, placeText, roadBetween } from './gazetteer';
import { MapCredits } from './MapCredits';
import type { MapScene, ScenePlace, SceneRoute } from './MapView';
import { useMapTone } from './useMapTone';
import lesson from '../learn/InteractiveBlocks.module.css';
import styles from './MapBlock.module.css';

const MapView = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));

type Payload = z.infer<typeof mapTaskPayload>;
type Of<K extends Payload['kind']> = Extract<Payload, { kind: K }>;

/** The task's scene, or null where it cannot be asked on a map. */
function useTaskScene(view: string, period: string, ids: string[]): MapScene | null {
  const { bibleTranslation } = usePreferences();
  if (!isFeatureEnabled('lessonMaps')) return null;
  const scene = buildScene({ view, period, places: ids, routes: [] }, bibleTranslation);
  return scene && scene.places.length === ids.length ? { ...scene, summary: 'Карта із завданням.' } : null;
}

function TaskMap({
  scene,
  places,
  routes = [],
  drawing,
  onPlace,
  list,
}: {
  scene: MapScene | null;
  /** How each point of the scene looks now. */
  places: (place: ScenePlace) => ScenePlace;
  routes?: SceneRoute[];
  drawing?: string[];
  onPlace?: (id: string) => void;
  /** The same task without a map. */
  list: ReactNode;
}) {
  const tone = useMapTone();
  const calm = useOptionalMotionCapabilities()?.effectiveIntensity === 'minimal';
  if (!scene) return <>{list}</>;
  return (
    <>
      <Suspense fallback={<div className={styles.loading} data-map-tone={tone} style={{ aspectRatio: scene.aspect }} />}>
        <MapView
          scene={{ ...scene, places: scene.places.map(places), routes }}
          tone={tone}
          drawing={drawing}
          calm={calm}
          fallback={list}
          onPlace={onPlace}
        />
      </Suspense>
      <MapCredits />
    </>
  );
}

function Verdict({
  correct,
  title,
  note,
  explanation,
  onRetry,
}: {
  correct: boolean;
  title: string;
  /** Said quietly under the title. */
  note?: string;
  explanation: string;
  /** Offered after a wrong answer, and wherever `note` reports slips. */
  onRetry: () => void;
}) {
  const { bibleTranslation } = usePreferences();
  return (
    <>
      <LessonVerdict tone={correct ? 'correct' : 'wrong'} title={title}>
        {note && <p className={styles.note}>{note}</p>}
        <p className={lesson.lessonVerdictText}>{placeText(explanation, bibleTranslation)}</p>
      </LessonVerdict>
      {(!correct || note) && (
        <Button variant="tertiary" onClick={onRetry}>
          Спробувати ще раз
        </Button>
      )}
    </>
  );
}

function FindTask({ blockId, payload }: { blockId: string; payload: Of<'find'> }) {
  const { bibleTranslation } = usePreferences();
  // The place to find is not always the first point a screen reader meets.
  const ids = seededShuffle([payload.target, ...payload.decoys], blockId);
  const scene = useTaskScene(payload.view, payload.period, ids);
  const [picked, setPicked] = useBlockState<string | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: state === null ? null : state === payload.target,
  }));
  const answered = picked !== null;
  const correct = picked === payload.target;
  const pick = (id: string) => !answered && setPicked(id);
  const state = (id: string) => (!answered ? 'idle' : id === payload.target ? 'correct' : id === picked ? 'wrong' : 'idle');

  return (
    <div className={styles.block}>
      <Kicker icon="target">Знайди на карті</Kicker>
      <p className={lesson.prompt}>
        {scene ? 'Торкнися міста' : 'Де тепер місто'}: {placeName(payload.target, bibleTranslation)}
      </p>
      <TaskMap
        scene={scene}
        places={(place) => ({
          ...place,
          quiet: !answered,
          mark: state(place.id) === 'idle' ? undefined : (state(place.id) as 'correct' | 'wrong'),
          ariaLabel: answered ? place.name : `Точка ${ids.indexOf(place.id) + 1} з ${ids.length}`,
        })}
        onPlace={pick}
        list={
          <div className={lesson.options}>
            {ids.map((id) => (
              <AnswerOption key={id} visualState={state(id)} disabled={answered} onClick={() => pick(id)} className={lesson.option}>
                {PLACES[id]?.modern ?? placeName(id, bibleTranslation)}
              </AnswerOption>
            ))}
          </div>
        }
      />
      {answered && (
        <Verdict
          correct={correct}
          title={correct ? 'Вірно' : `Не зовсім. Це ${placeName(picked, bibleTranslation)}`}
          explanation={payload.explanation}
          onRetry={() => setPicked(null)}
        />
      )}
    </div>
  );
}

function RouteTask({ blockId, payload }: { blockId: string; payload: Of<'route'> }) {
  const { bibleTranslation } = usePreferences();
  const { stops } = payload;
  const shuffled = seededShuffle(stops, blockId);
  const scene = useTaskScene(payload.view, payload.period, shuffled);
  const [{ reached, mistakes }, setProgress] = useBlockState<{ reached: number; mistakes: number }>(
    blockId,
    { reached: 0, mistakes: 0 },
    (state) => ({ done: state.reached === stops.length, correct: state.mistakes === 0 }),
  );
  const [miss, setMiss] = useState<string | null>(null);
  const done = reached === stops.length;
  const taken = (id: string) => stops.indexOf(id) < reached;

  const pick = (id: string) => {
    if (done || taken(id)) return;
    // A wrong tap keeps what is already laid.
    if (id === stops[reached]) {
      setMiss(null);
      setProgress({ reached: reached + 1, mistakes });
    } else {
      setMiss(id);
      setProgress({ reached, mistakes: mistakes + 1 });
    }
  };
  const retry = () => {
    setMiss(null);
    setProgress({ reached: 0, mistakes: 0 });
  };

  const legs = stops.slice(1, reached).map(
    (to, i): SceneRoute => ({
      id: `leg-${i}`,
      tone: 'main',
      label: 'Твій шлях',
      // The road the gazetteer knows; else straight, dashed as every way the text does not describe.
      legs: roadBetween(stops[i], to, payload.period) ?? [
        { mode: 'land', probable: true, points: [PLACES[stops[i]]?.at, PLACES[to]?.at] as LonLat[] },
      ],
    }),
  );
  const numbered = (id: string, name: string) => (taken(id) ? `${stops.indexOf(id) + 1}. ${name}` : name);

  return (
    <div className={styles.block}>
      <Kicker icon="target">Проклади шлях</Kicker>
      <p className={lesson.prompt}>{placeText(payload.prompt ?? 'Торкайся міст по порядку, як вони йдуть у дорозі.', bibleTranslation)}</p>
      {!done && (
        <p className={styles.note} role="status">
          {miss ? `${placeName(miss, bibleTranslation)} не наступна. Спробуй інше місто.` : `${reached} з ${stops.length}`}
        </p>
      )}
      <TaskMap
        scene={scene}
        routes={legs}
        drawing={legs.length ? [legs[legs.length - 1].id] : undefined}
        places={(place) => ({
          ...place,
          name: numbered(place.id, place.name),
          mark: taken(place.id) ? 'correct' : miss === place.id ? 'wrong' : undefined,
          ariaLabel: numbered(place.id, place.name),
        })}
        onPlace={pick}
        list={
          <div className={lesson.options}>
            {shuffled.map((id) => (
              <AnswerOption
                key={id}
                visualState={taken(id) ? 'correct' : miss === id ? 'wrong' : 'idle'}
                disabled={taken(id)}
                onClick={() => pick(id)}
                className={lesson.option}
              >
                {numbered(id, placeName(id, bibleTranslation))}
              </AnswerOption>
            ))}
          </div>
        }
      />
      {done && (
        <Verdict
          // The road is laid. Slips are counted as before, but they are not a failure.
          correct
          title="Шлях прокладено"
          note={mistakes ? `По дорозі: ${mistakes} ${plural(mistakes, 'хибний дотик', 'хибні дотики', 'хибних дотиків')}.` : undefined}
          explanation={payload.explanation}
          onRetry={retry}
        />
      )}
    </div>
  );
}

function EventTask({ blockId, payload }: { blockId: string; payload: Of<'event'> }) {
  const { bibleTranslation } = usePreferences();
  const scene = useTaskScene(payload.view, payload.period, [payload.place]);
  const [selected, setSelected] = useBlockState<number | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: state === null ? null : state === payload.correctIndex,
  }));
  const answered = selected !== null;
  const correct = selected === payload.correctIndex;
  const name = placeName(payload.place, bibleTranslation);

  return (
    <div className={styles.block}>
      <Kicker icon="target">Що тут сталося</Kicker>
      <p className={lesson.prompt}>{placeText(payload.prompt, bibleTranslation)}</p>
      <TaskMap
        scene={scene}
        places={(place) => ({ ...place, main: true, quiet: !answered })}
        list={<p className={styles.note}>Місце: {name}</p>}
      />
      <div className={lesson.options}>
        {payload.options.map((option, index) => (
          <AnswerOption
            key={option}
            visualState={!answered ? 'idle' : index === payload.correctIndex ? 'correct' : index === selected ? 'wrong' : 'idle'}
            disabled={answered}
            onClick={() => setSelected(index)}
            className={lesson.option}
          >
            {placeText(option, bibleTranslation)}
          </AnswerOption>
        ))}
      </div>
      {answered && (
        <Verdict
          correct={correct}
          title={correct ? `Вірно. Це ${name}` : 'Не зовсім'}
          explanation={payload.explanation}
          onRetry={() => setSelected(null)}
        />
      )}
    </div>
  );
}

export function MapTaskBlock({ blockId, payload }: { blockId: string; payload: Payload }) {
  if (payload.kind === 'find') return <FindTask blockId={blockId} payload={payload} />;
  if (payload.kind === 'route') return <RouteTask blockId={blockId} payload={payload} />;
  return <EventTask blockId={blockId} payload={payload} />;
}
