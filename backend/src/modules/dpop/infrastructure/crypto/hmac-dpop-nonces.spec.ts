import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { HmacDpopNonces } from './hmac-dpop-nonces.js';

const config = (key: string) =>
  new ConfigService<Env, true>({ GATEHOUSE_KEY_ENCRYPTION_KEY: key });

describe('HmacDpopNonces', () => {
  const key = Buffer.alloc(32, 1).toString('base64');
  let clock: ManualClock;
  let nonces: HmacDpopNonces;

  beforeEach(() => {
    clock = new ManualClock();
    nonces = new HmacDpopNonces(config(key), clock);
  });

  it('accepts a nonce it issued', () => {
    expect(nonces.isFresh(nonces.issue())).toBe(true);
  });

  it('accepts a nonce issued by another instance with the same key', () => {
    const other = new HmacDpopNonces(config(key), clock);

    expect(nonces.isFresh(other.issue())).toBe(true);
  });

  it('keeps a nonce fresh for five minutes', () => {
    const nonce = nonces.issue();

    clock.advance(300);
    expect(nonces.isFresh(nonce)).toBe(true);
    clock.advance(1);
    expect(nonces.isFresh(nonce)).toBe(false);
  });

  it('rejects a nonce from the future', () => {
    clock.advance(60);
    const nonce = nonces.issue();
    clock.advance(-60);

    expect(nonces.isFresh(nonce)).toBe(false);
  });

  it('rejects a nonce whose time was changed', () => {
    const [issuedAt, mac] = nonces.issue().split('.');

    expect(nonces.isFresh(`${Number(issuedAt) + 100}.${mac}`)).toBe(false);
  });

  it('rejects a nonce signed with another key', () => {
    const other = new HmacDpopNonces(
      config(Buffer.alloc(32, 2).toString('base64')),
      clock,
    );

    expect(nonces.isFresh(other.issue())).toBe(false);
  });

  it.each(['', 'abc', '123', '123.abc.def', 'x.abc'])(
    'rejects the malformed nonce "%s"',
    (nonce) => {
      expect(nonces.isFresh(nonce)).toBe(false);
    },
  );
});
