import { describe, expect, it } from 'vitest';
import { toHex } from './index';

describe('toHex', () => {
  it('encodes bytes as hexadecimal', () => {
    expect(toHex(new Uint8Array([0, 15, 255]))).toBe('000fff');
  });
});
