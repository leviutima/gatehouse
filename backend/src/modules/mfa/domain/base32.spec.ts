import { base32Encode } from './base32.js';

describe('base32Encode', () => {
  it.each([
    ['', ''],
    ['f', 'MY'],
    ['fo', 'MZXQ'],
    ['foo', 'MZXW6'],
    ['foob', 'MZXW6YQ'],
    ['fooba', 'MZXW6YTB'],
    ['foobar', 'MZXW6YTBOI'],
  ])('encodes %j as the RFC 4648 vector without padding', (input, output) => {
    expect(base32Encode(Buffer.from(input))).toBe(output);
  });
});
