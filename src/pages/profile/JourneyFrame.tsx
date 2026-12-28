import { useId } from 'react';
import styles from './JourneyProfile.module.css';

export function frameStage(level: number) {
  return level >= 100 ? 5 : level >= 50 ? 4 : level >= 25 ? 3 : level >= 10 ? 2 : level >= 5 ? 1 : 0;
}

export const frameNames = ['Без оздоблення', 'Мідний кант', 'Срібна зоря', 'Золотий обрій', 'Крила світла', 'Сузір’я'];

export function JourneyFrame({ stage }: { stage: number }) {
  const id = useId();
  if (!stage) return null;
  const metal = 'url(#' + id + ')';
  const ornate = stage >= 3;
  return (
    <svg aria-hidden="true" className={styles.filigree} viewBox="0 0 640 360" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.8" y2="1">
          {['--metal-shade','--metal-light','--accent-spiritual','--metal-shade','--metal-light','--accent-spiritual'].map((color, i) =>
            <stop key={i} offset={i / 5} stopColor={'var(' + color + ')'} />)}
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="632" height="352" rx="48" fill="none" stroke={metal} strokeWidth={ornate ? 10 : 5} />
      {stage >= 2 && <rect x="14" y="14" width="612" height="332" rx="37" fill="none" stroke={metal} strokeWidth="2" />}
      {['', 'translate(640 0) scale(-1 1)', 'translate(0 360) scale(1 -1)', 'translate(640 360) scale(-1 -1)'].map(t =>
        <g key={t} transform={t} strokeLinejoin="round">
          <path d="M10 78 L10 44 Q10 10 44 10 H78 Q46 15 34 34 Q15 46 10 78" fill={metal} />
          {ornate && <>
            <path d="M11 117 Q13 45 64 37 Q46 51 39 73 L30 60 Z M117 11 Q45 13 37 64 Q51 46 73 39 L60 30 Z" fill={metal}/>
            <path d="M39 19 L56 39 39 59 22 39Z" stroke={metal} strokeWidth="4" fill="var(--brand-primary)" />
            <path d="M39 25 L44 39 39 51 34 39Z" fill="var(--metal-light)" />
          </>}
        </g>)}
      {stage >= 2 && <g transform="translate(320 4)">
        {stage >= 4 && [-1, 1].map(side => <g key={side} transform={'scale(' + side + ' 1)'} fill={metal}>
          <path d="M0 0H163 Q131 26 75 24 Q103 30 128 26 Q101 46 52 38 Q76 48 98 45 Q49 66 0 34Z" />
          <path d="M12 18 Q62 36 148 6 M7 25 Q58 45 120 24" fill="none" stroke="var(--metal-shade)" strokeWidth="2"/>
        </g>)}
        <path d="M-46 1 H46 L0 50Z" fill="var(--brand-primary)" stroke={metal} strokeWidth="5"/>
        <path d="M0 0 L5 16 20 20 5 24 0 40 -5 24 -20 20 -5 16Z" fill="var(--metal-light)" />
      </g>}
      {stage >= 5 && [135,175,215,425,465,505].map(x =>
        <path key={x} transform={'translate(' + x + ' 321)'} d="M0 -16 L4 -4 13 0 4 4 0 16 -4 4 -13 0 -4 -4Z" fill={metal}/>)}
    </svg>
  );
}
