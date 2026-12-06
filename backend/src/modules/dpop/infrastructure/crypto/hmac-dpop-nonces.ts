import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { DpopNonces } from '../../application/dpop-nonces.js';

const NONCE_LIFETIME_SECONDS = 300;
const CLOCK_SKEW_SECONDS = 5;
const KEY_INFO = 'gatehouse:dpop-nonce';

@Injectable()
export class HmacDpopNonces extends DpopNonces {
  private readonly key: Buffer;

  constructor(
    config: ConfigService<Env, true>,
    private readonly clock: Clock,
  ) {
    super();
    const secret = Buffer.from(
      config.get('GATEHOUSE_KEY_ENCRYPTION_KEY', { infer: true }),
      'base64',
    );
    this.key = Buffer.from(hkdfSync('sha256', secret, '', KEY_INFO, 32));
  }

  issue(): string {
    const issuedAt = Math.floor(this.clock.now().getTime() / 1000).toString();
    return `${issuedAt}.${this.mac(issuedAt)}`;
  }

  isFresh(nonce: string): boolean {
    const [issuedAt, mac, ...rest] = nonce.split('.');
    if (!issuedAt || !mac || rest.length > 0 || !/^\d+$/.test(issuedAt)) {
      return false;
    }
    const expected = Buffer.from(this.mac(issuedAt));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      return false;
    }
    const age =
      Math.floor(this.clock.now().getTime() / 1000) - Number(issuedAt);
    return age >= -CLOCK_SKEW_SECONDS && age <= NONCE_LIFETIME_SECONDS;
  }

  private mac(issuedAt: string): string {
    return createHmac('sha256', this.key).update(issuedAt).digest('base64url');
  }
}
