import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { qrMatrix } from './qr';

// Hashes of matrices that matched another encoder (npm's bundled `qrcode-terminal`,
// version 4, level M, mask 0) module for module.
const digest = (text: string) => createHash('sha256')
  .update(qrMatrix(text)!.map(row => row.map(Number).join('')).join('')).digest('hex').slice(0, 16);

describe('qrMatrix', () => {
  it('encodes a link, a short text, a full one and Cyrillic', () => {
    expect(digest('https://t.me/biblegames_bot?startapp=f_ABCDEFGH23')).toBe('dc860c95c5e5e2dd');
    expect(digest('a')).toBe('415f06ee1147d31c');
    expect(digest('x'.repeat(62))).toBe('6224a6f3a0bbc68b');
    expect(digest('привіт світе')).toBe('bfcb28cef3713ab5');
  });

  it('refuses text that does not fit', () => {
    expect(qrMatrix('x'.repeat(63))).toBeNull();
  });
});
