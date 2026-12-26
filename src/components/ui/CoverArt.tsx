import type { CSSProperties } from 'react';
import { isFeatureEnabled } from '../../lib/flags';
import { cx } from './cx';
import styles from './CoverArt.module.css';

type Glyph = 'rays' | 'path' | 'wave';

interface CoverArtProps {
  /** Any stable id (plan/module/lesson id) — deterministically varies the hue so each card reads as its own. */
  seed: string;
  glyph?: Glyph;
  /** Darkens the lower half so white text/badges stay readable on top (Phase 3.5 §4 hero-card pattern). */
  scrim?: boolean;
  /** Fades the bottom edge into the page background instead of a hard crop — for a card-inset cover, not a full-bleed one. */
  fade?: boolean;
  className?: string;
  style?: CSSProperties;
  /**
   * Explicit hue (0–360) for the design-v2 mesh gradient, when the caller
   * knows the content's identity color (game modes, shop items). Omitted →
   * derived from `seed`, so every plan/lesson still reads as its own.
   */
  hue?: number;
}

/**
 * Generated cover art (Phase 3.5 §4/§6 WS3): a brand-gradient field plus a
 * thin line-art glyph, no image assets. Colors come from the active theme's
 * `--brand-primary`/`--accent-spiritual` tokens (not hardcoded hex) so it
 * reads correctly under every `CosmeticTheme`, not just `aurora`. `seed`
 * only rotates the hue slightly so repeated plans/lessons don't look
 * identical — it never changes which two tokens anchor the gradient.
 */
export function CoverArt({ seed, glyph = 'rays', scrim, fade, className, style, hue }: CoverArtProps) {
  // design-v2 (Phase 3.5): the prototype's `Cover` builds its art from one hue
  // per piece of content — a three-stop HSL mesh, not the theme's two brand
  // tokens. Flag off keeps the token-derived gradient every pre-3.5 cosmetic
  // theme was designed around.
  const designSystemV2 = isFeatureEnabled('designSystemV2');
  const hueShift = hueShiftFromSeed(seed);
  const jonah = designSystemV2 && seed === 'showcase-jonah';
  const meshHue = hue ?? (jonah ? 205 : hueFromSeed(seed));
  const baseStyle: CSSProperties = designSystemV2
    ? {
        background: `linear-gradient(135deg, hsl(${meshHue} 72% 32%) 0%, hsl(${meshHue + 26} 64% 22%) 60%, hsl(${meshHue + 50} 58% 16%) 100%)`,
      }
    : { filter: `hue-rotate(${hueShift}deg)` };
  return (
    <div className={cx(styles.cover, className)} style={style} aria-hidden="true">
      <div className={styles.base} style={baseStyle} />
      <div className={styles.glow} />
      {jonah ? (
        <svg className={styles.landscape} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
          <path fill="#ffc990" opacity=".34" d="M0 95Q90 83 150 91T320 87V129H0Z" />
          <path fill="#195472" d="M0 88Q70 101 141 94T320 92V180H0Z" />
          <path stroke="#ffdea4" opacity=".7" strokeWidth="2" strokeLinecap="round" d="M215 98h24m-10 6h19m-38 6h26m-10 7h20m-45 7h27" />
          <path fill="#102938" d="M121 101Q161 109 195 99L184 114H137Z" />
          <path stroke="#142d43" strokeWidth="3" d="M159 105V41" />
          <path fill="#ffe6bd" d="M155 45Q131 63 124 95L155 98Z" />
          <path fill="#ffbd86" d="M163 51Q175 82 194 95L163 98Z" />
          <path fill="#143654" d="M0 104Q48 93 105 109T228 112T320 108V180H0Z" />
          <path fill="#0a1c38" d="M0 123Q67 143 142 126T270 129T320 130V180H0Z" />
        </svg>
      ) : designSystemV2 && glyph === 'rays' ? (
        <svg className={styles.landscape} viewBox="0 0 320 180" preserveAspectRatio="none">
          <path fill="#423268" opacity=".45" d="M0 58 28 54 82 78 112 69 137 77 178 62 208 71 237 67 282 45 320 53V180H0Z" />
          <path fill="#231c49" opacity=".6" d="M0 66Q65 73 127 100L176 85 218 93 258 75 280 76 320 57V180H0Z" />
          <path fill="#100e2b" opacity=".7" d="M0 80Q65 92 118 117T242 111L320 80V180H0Z" />
        </svg>
      ) : (
        <svg className={styles.glyph} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
          <g stroke="rgba(255,255,255,0.32)" strokeWidth="1" fill="none">
            {glyph === 'rays' &&
              Array.from({ length: 9 }, (_, i) => (
                <line key={i} x1="230" y1="34" x2={40 + i * 34} y2="196" />
              ))}
            {glyph === 'path' && (
              <>
                <path d="M-10 150 C 70 120, 90 70, 170 60 S 290 30, 340 10" />
                <path d="M-10 172 C 80 146, 110 96, 190 86 S 300 56, 340 36" opacity="0.6" />
              </>
            )}
            {glyph === 'wave' &&
              Array.from({ length: 5 }, (_, i) => (
                <path
                  key={i}
                  d={`M-10 ${70 + i * 26} C 60 ${50 + i * 26}, 120 ${96 + i * 26}, 200 ${74 + i * 26} S 300 ${44 + i * 26}, 340 ${64 + i * 26}`}
                  opacity={0.8 - i * 0.13}
                />
              ))}
          </g>
        </svg>
      )}
      {fade && <div className={styles.fade} />}
      {scrim && <div className={styles.scrim} />}
    </div>
  );
}

/** Full-circle hue from the same deterministic hash — design-v2 mesh gradient. */
function hueFromSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  }
  return hash;
}

/** Deterministic, no external hash dep — good enough for "looks different per id", not for anything security-sensitive. */
function hueShiftFromSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  }
  return (hash % 60) - 30;
}
