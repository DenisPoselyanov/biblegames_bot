/**
 * QR code for one short link, as rows of dark (`true`) and light modules.
 *
 * Only what invite links need: version 4 (33×33), error correction M, byte
 * mode, up to 62 characters. Longer text gives `null` and the screen shows the
 * link alone. The mask is fixed: a reader takes any of the eight.
 */
const SIZE = 33;
const CAPACITY = 62;
const BLOCK = 32;
const EC = 18;
/** Format bits for level M and mask 0 (ISO/IEC 18004, table C.1). */
const FORMAT = 0b101010000010010;

const exp: number[] = [];
const log: number[] = [];
for (let i = 0, x = 1; i < 255; i++) {
  exp[i] = x;
  log[x] = i;
  x = x << 1 ^ (x & 128 ? 0x11d : 0);
}
const mul = (a: number, b: number) => a && b ? exp[(log[a] + log[b]) % 255] : 0;

/** Reed–Solomon remainder of `data` for `EC` check bytes. */
function check(data: number[]): number[] {
  let generator = [1];
  for (let i = 0; i < EC; i++) {
    const next = [...generator, 0];
    generator.forEach((g, j) => { next[j + 1] ^= mul(g, exp[i]); });
    generator = next;
  }
  const rest = [...data, ...Array<number>(EC).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    generator.forEach((g, j) => { rest[i + j] ^= mul(g, lead); });
  }
  return rest.slice(data.length);
}

function codewords(bytes: number[]): number[] {
  const bits = [0, 1, 0, 0];
  const push = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i--) bits.push(value >> i & 1);
  };
  push(bytes.length, 8);
  for (const byte of bytes) push(byte, 8);
  for (let i = 0; i < 4 && bits.length < BLOCK * 16; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < BLOCK * 2; pad ^= 0xec ^ 0x11) data.push(pad);
  const blocks = [data.slice(0, BLOCK), data.slice(BLOCK)];
  const checks = blocks.map(check);
  const weave = (parts: number[][]) => parts[0].flatMap((_, i) => parts.map(part => part[i]));
  return [...weave(blocks), ...weave(checks)];
}

export function qrMatrix(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > CAPACITY) return null;
  const grid: (boolean | undefined)[][] = Array.from({ length: SIZE }, () => Array(SIZE));

  const finder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      if (grid[top + r] === undefined || left + c < 0 || left + c >= SIZE) continue;
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      grid[top + r][left + c] = ring !== 2 && ring !== 4;
    }
  };
  finder(0, 0); finder(0, SIZE - 7); finder(SIZE - 7, 0);
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
    grid[26 + r][26 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1;
  }
  for (let i = 8; i < SIZE - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
  for (let i = 0; i < 15; i++) {
    const dark = Boolean(FORMAT >> i & 1);
    grid[i < 6 ? i : i < 8 ? i + 1 : SIZE - 15 + i][8] = dark;
    grid[8][i < 8 ? SIZE - 1 - i : i === 8 ? 7 : 14 - i] = dark;
  }
  grid[SIZE - 8][8] = true;

  const words = codewords(bytes);
  let bit = 0;
  for (let right = SIZE - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let step = 0; step < SIZE; step++) {
      const r = up ? SIZE - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (grid[r][c] !== undefined) continue;
        const dark = Boolean((words[bit >> 3] ?? 0) >> (7 - (bit & 7)) & 1);
        bit++;
        grid[r][c] = dark !== ((r + c) % 2 === 0);
      }
    }
  }
  return grid as boolean[][];
}
