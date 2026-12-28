/** The road of «Подорож»: chapters, round stops and the way already walked. */
import { useEffect, useRef, type CSSProperties } from 'react';
import { Icon } from '../../components/Icon';
import { useMotionCapabilities } from '../../components/motion';
import { cx, ProgressBar } from '../../components/ui';
import type { JourneyStop } from './journeyStops';
import styles from './JourneyMap.module.css';

/** Sideways sway of the road, and the height of one stop (matches the CSS). */
const SWAY = [0, 22, 36, 22];
const ROW = 96;
const HEADING = 72;
const NODE_CENTRE = 32;

interface Props {
  title: string;
  cover?: string;
  stops: JourneyStop[];
  reached: number;
  /** The stop just walked: its stretch of road draws itself. */
  fresh: number | null;
  onOpen: (index: number) => void;
}

export function JourneyMap({ title, cover, stops, reached, fresh, onOpen }: Props) {
  const calm = useMotionCapabilities().effectiveIntensity === 'minimal';
  const finished = reached >= stops.length;
  const here = useRef<HTMLLIElement>(null);

  // Back on the map, bring the next stop into view.
  useEffect(() => {
    if (reached > 0) here.current?.scrollIntoView({ block: 'center' });
  }, [reached]);

  const chapters: Array<{ title: string; from: number; stops: JourneyStop[] }> = [];
  stops.forEach((stop, i) => {
    const last = chapters.at(-1);
    if (last?.title === stop.chapter) last.stops.push(stop);
    else chapters.push({ title: stop.chapter, from: i, stops: [stop] });
  });

  return (
    <div className={cx(styles.map, calm && styles.calm)}>
      <header className={styles.hero}>
        {cover && <img src={cover} alt="" />}
        <div className={styles.heroText}>
          <h1>{title}</h1>
          <p role="status">{finished ? 'Увесь шлях пройдено' : `Пройдено ${reached} з ${stops.length} зупинок`}</p>
          <ProgressBar value={(reached / stops.length) * 100} />
        </div>
      </header>

      <div>
      {chapters.map((chapter) => {
        const passed = Math.max(0, Math.min(chapter.stops.length, reached - chapter.from));
        const complete = passed === chapter.stops.length;
        return (
          <section key={chapter.from} className={styles.chapter}>
            <h2 className={cx(styles.chapterTitle, complete && styles.complete)}>
              <span>{chapter.title}</span>
              <span className={styles.count}>
                {complete && <Icon name="check" size={14} />}
                {passed} з {chapter.stops.length}
              </span>
            </h2>
            <ol className={styles.road}>
              {chapter.stops.map((stop, n) => {
                const i = chapter.from + n;
                const done = i < reached;
                const current = i === reached;
                const x = NODE_CENTRE + SWAY[i % SWAY.length];
                const next = NODE_CENTRE + SWAY[(i + 1) % SWAY.length];
                // Between chapters the road runs on, past the next heading.
                const length = n === chapter.stops.length - 1 ? ROW + HEADING : ROW;
                const way = `M${x} ${ROW / 2} C${x} ${ROW / 2 + length / 2} ${next} ${ROW / 2 + length / 2} ${next} ${ROW / 2 + length}`;
                return (
                  <li
                    key={stop.blocks[0].id}
                    ref={current ? here : undefined}
                    className={cx(
                      done && styles.done,
                      current && styles.current,
                      i === fresh && styles.fresh,
                      fresh !== null && i === fresh + 1 && styles.arrived,
                    )}
                    style={{ '--sway': `${SWAY[i % SWAY.length]}px` } as CSSProperties}
                  >
                    {i < stops.length - 1 && (
                      <svg className={styles.segment} width="100" height={ROW} aria-hidden="true">
                        <path className={styles.ahead} d={way} />
                        {done && <path className={styles.walked} pathLength={1} d={way} />}
                      </svg>
                    )}
                    <button type="button" disabled={i > reached} onClick={() => onOpen(i)}>
                      <span className={styles.node} aria-hidden="true">
                        <Icon name={done ? 'check' : stop.icon} size={current ? 26 : 22} strokeWidth={done ? 2.5 : 1.5} />
                      </span>
                      <span className={styles.text}>
                        <span className={styles.stopTitle}>{stop.title}</span>
                        <span className={styles.stopHint}>
                          {done ? 'Пройдено' : current ? 'Ти тут' : `Зупинка ${i + 1}`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      </div>

      <div className={cx(styles.finish, finished && styles.reached)}>
        <span aria-hidden="true"><Icon name="flag" size={32} /></span>
        <p>Фініш</p>
      </div>
    </div>
  );
}
