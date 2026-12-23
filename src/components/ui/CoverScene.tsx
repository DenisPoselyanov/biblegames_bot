import { useId } from 'react';
import { coverHash, type CoverSceneName } from '../../lib/coverScene';
import styles from './CoverScene.module.css';

const STARS: Array<[number, number, number]> = [
  [38, 26, 0.9], [74, 48, 0.6], [102, 18, 0.7], [131, 40, 0.5], [158, 14, 0.9],
  [186, 34, 0.6], [252, 22, 0.8], [276, 52, 0.6], [298, 30, 0.7], [60, 70, 0.5],
];

/**
 * design-v2 cover illustration: four quiet dusk scenes sharing one palette
 * (`--art-*` in index.css). The subject stays in the upper middle, because
 * `slice` crops the sides on square thumbnails and heroes put text at the
 * bottom. `seed` only mirrors the drawing, never recolours it.
 */
export function CoverScene({ scene, seed }: { scene: CoverSceneName; seed: string }) {
  const id = useId().replace(/:/g, '');
  const mirrored = coverHash(seed) % 2 === 1;
  const sky = `url(#${id}sky)`;
  const halo = `url(#${id}halo)`;
  return (
    <svg className={styles.scene} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={styles.stopSkyTop} />
          <stop offset="0.38" className={styles.stopSkyMid} />
          <stop offset="0.6" className={styles.stopSkyLow} />
        </linearGradient>
        <radialGradient id={`${id}halo`}>
          <stop offset="0" className={styles.stopHaloIn} />
          <stop offset="1" className={styles.stopHaloOut} />
        </radialGradient>
      </defs>
      <g transform={mirrored ? 'translate(320 0) scale(-1 1)' : undefined}>
        <rect width="320" height="200" fill={sky} />
        <g className={styles.star}>
          {STARS.map(([x, y, o]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" opacity={o} />
          ))}
        </g>
        {scene === 'sea' && <Sea halo={halo} />}
        {scene === 'mountain' && <Mountain halo={halo} />}
        {scene === 'lamp' && <Lamp halo={halo} />}
        {scene === 'path' && <Path halo={halo} />}
      </g>
    </svg>
  );
}

function Sea({ halo }: { halo: string }) {
  return (
    <>
      <circle cx="206" cy="98" r="62" fill={halo} />
      <circle cx="206" cy="98" r="17" className={styles.light} />
      <path className={styles.far} d="M0 104 H320 V200 H0 Z" />
      <g className={styles.glint}>
        <path d="M190 109 h32 M196 115 h22 M186 122 h30 M200 129 h18" />
      </g>
      {/* The ship to Tarshish: hull, mast, one full sail. */}
      <path className={styles.sail} d="M139 58 C160 66 165 84 160 100 H139 Z" />
      <path className={styles.sailShade} d="M135 64 C124 76 119 90 118 100 H135 Z" />
      <path className={styles.mast} d="M137 52 V108" />
      <path className={styles.ink} d="M104 105 C118 109 158 109 176 101 C172 115 163 122 152 122 H124 C113 122 107 115 104 105 Z" />
      <path className={styles.mid} d="M0 122 C26 114 48 128 78 121 S132 114 162 121 S220 129 250 120 S300 115 320 121 V200 H0 Z" />
      <path className={styles.near} d="M0 142 C34 132 58 148 96 140 S160 132 198 141 S268 149 320 137 V200 H0 Z" />
      <path className={styles.ink} d="M0 166 C44 155 84 172 130 163 S232 156 320 168 V200 H0 Z" />
    </>
  );
}

function Mountain({ halo }: { halo: string }) {
  return (
    <>
      <circle cx="196" cy="62" r="66" fill={halo} />
      <circle cx="196" cy="62" r="15" className={styles.light} />
      <path className={styles.far} d="M0 126 L44 96 L78 114 L112 84 L150 116 L214 88 L262 118 L292 100 L320 116 V200 H0 Z" />
      <path className={styles.mid} d="M52 156 L148 52 L172 80 L186 74 L262 156 Z" />
      <path className={styles.lit} d="M148 52 L172 80 L186 74 L262 156 H196 L170 118 L176 100 Z" />
      <path className={styles.near} d="M0 146 C40 134 78 150 122 144 S214 132 256 144 S304 148 320 142 V200 H0 Z" />
      <path className={styles.ink} d="M0 170 C52 158 108 174 164 166 S268 160 320 170 V200 H0 Z" />
    </>
  );
}

function Lamp({ halo }: { halo: string }) {
  return (
    <>
      {/* Arched window niche, a clay oil lamp on its sill. */}
      <path className={styles.near} d="M0 0 H320 V200 H0 Z M104 146 V78 A56 56 0 0 1 216 78 V146 Z" fillRule="evenodd" />
      <circle cx="184" cy="88" r="70" fill={halo} />
      <path className={styles.ink} d="M84 146 H236 V156 H84 Z" />
      <path className={styles.ink} d="M0 170 H320 V200 H0 Z" opacity="0.55" />
      <path className={styles.clay} d="M126 122 C126 114 140 111 156 111 C170 111 176 117 192 114 C190 128 178 146 158 146 H148 C134 146 126 134 126 122 Z" />
      <path className={styles.clayLine} d="M127 119 C113 115 110 131 130 135" />
      <path className={styles.flame} d="M187 113 C177 101 187 94 188 80 C198 92 201 104 191 113 Z" />
    </>
  );
}

function Path({ halo }: { halo: string }) {
  return (
    <>
      <circle cx="176" cy="92" r="66" fill={halo} />
      <circle cx="176" cy="92" r="16" className={styles.light} />
      <path className={styles.far} d="M0 112 C40 92 84 98 122 106 S214 92 252 98 S306 104 320 98 V200 H0 Z" />
      <path className={styles.mid} d="M0 132 C48 112 104 118 150 116 S262 122 320 112 V200 H0 Z" />
      <path className={styles.near} d="M0 156 C58 138 128 148 184 142 S278 138 320 146 V200 H0 Z" />
      <path className={styles.road} d="M172 116 C186 124 146 130 150 141 C156 153 208 158 176 200 H92 C146 166 128 154 134 141 C139 130 172 124 166 116 Z" />
      <g className={styles.ink}>
        <path d="M232 146 C222 128 226 104 232 90 C238 104 242 128 232 146 Z" />
        <path d="M250 147 C243 134 246 118 250 107 C255 118 258 134 250 147 Z" />
        <path d="M84 150 C76 134 79 116 84 104 C90 116 93 134 84 150 Z" />
      </g>
    </>
  );
}
