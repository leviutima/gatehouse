import { base32Encode } from './base32.js';

export const RECOVERY_CODE_COUNT = 10;
export const RECOVERY_CODE_BYTES = 10;
const GROUP_LENGTH = 4;
const NORMALIZED_PATTERN = /^[A-Z2-7]{16}$/;

export function recoveryCodeFromBytes(bytes: Uint8Array): string {
  const encoded = base32Encode(bytes).toLowerCase();
  const groups: string[] = [];
  for (let start = 0; start < encoded.length; start += GROUP_LENGTH) {
    groups.push(encoded.slice(start, start + GROUP_LENGTH));
  }
  return groups.join('-');
}

export function normalizeRecoveryCode(input: string): string | null {
  const normalized = input.replace(/[\s-]/g, '').toUpperCase();
  return NORMALIZED_PATTERN.test(normalized) ? normalized : null;
}
