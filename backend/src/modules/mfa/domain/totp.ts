import { createHmac } from 'node:crypto';

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
const ACCEPTED_DRIFT_STEPS = 1;
const CODE_PATTERN = /^\d{6}$/;

export function totpStep(now: Date): number {
  return Math.floor(now.getTime() / 1000 / TOTP_PERIOD_SECONDS);
}

export function totpCode(secret: Uint8Array, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** TOTP_DIGITS).toString().padStart(TOTP_DIGITS, '0');
}

export function isTotpCodeShaped(code: string): boolean {
  return CODE_PATTERN.test(code);
}

export function matchingTotpStep(
  secret: Uint8Array,
  code: string,
  now: Date,
): number | null {
  if (!isTotpCodeShaped(code)) {
    return null;
  }
  const current = totpStep(now);
  let matched: number | null = null;
  for (
    let step = current - ACCEPTED_DRIFT_STEPS;
    step <= current + ACCEPTED_DRIFT_STEPS;
    step++
  ) {
    if (totpCode(secret, step) === code && matched === null) {
      matched = step;
    }
  }
  return matched;
}
