import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { DpopProofReplayRepository } from '../../domain/repositories/dpop-proof-replay.repository.js';
import { DpopNonces } from '../dpop-nonces.js';
import { DpopProofReader } from '../dpop-proof-reader.js';

const MAX_PROOF_AGE_SECONDS = 60;
const CLOCK_SKEW_SECONDS = 5;

export interface DpopProofCheck {
  proof: string | undefined;
  method: string;
  url: string;
  accessToken?: string;
}

export type DpopProofError = 'invalid_dpop_proof' | 'use_dpop_nonce';

export type DpopProofResult =
  | { valid: true; jkt: string }
  | { valid: false; error: DpopProofError; description: string };

@Injectable()
export class DpopProofVerifier {
  constructor(
    private readonly reader: DpopProofReader,
    private readonly nonces: DpopNonces,
    private readonly replays: DpopProofReplayRepository,
    private readonly clock: Clock,
  ) {}

  async verify({
    proof,
    method,
    url,
    accessToken,
  }: DpopProofCheck): Promise<DpopProofResult> {
    if (!proof) {
      return invalid('A DPoP proof is required');
    }
    const read = await this.reader.read(proof);
    if (!read) {
      return invalid('The DPoP proof is not a valid signed proof');
    }
    if (read.htm !== method.toUpperCase() || !sameTarget(read.htu, url)) {
      return invalid('The DPoP proof was made for another request');
    }

    const now = this.clock.now();
    const age = (now.getTime() - read.issuedAt.getTime()) / 1000;
    if (age > MAX_PROOF_AGE_SECONDS || age < -CLOCK_SKEW_SECONDS) {
      return invalid('The DPoP proof is too old or from the future');
    }
    if (accessToken !== undefined && read.ath !== tokenHash(accessToken)) {
      return invalid('The DPoP proof was made for another access token');
    }
    if (read.nonce === undefined || !this.nonces.isFresh(read.nonce)) {
      return {
        valid: false,
        error: 'use_dpop_nonce',
        description: 'The DPoP proof must carry a fresh server nonce',
      };
    }

    const firstUse = await this.replays.remember(
      {
        jkt: read.jkt,
        jti: read.jti,
        expiresAt: new Date(
          read.issuedAt.getTime() +
            (MAX_PROOF_AGE_SECONDS + CLOCK_SKEW_SECONDS) * 1000,
        ),
      },
      now,
    );
    if (!firstUse) {
      return invalid('The DPoP proof was already used');
    }
    return { valid: true, jkt: read.jkt };
  }
}

function invalid(description: string): DpopProofResult {
  return { valid: false, error: 'invalid_dpop_proof', description };
}

function tokenHash(accessToken: string): string {
  return createHash('sha256').update(accessToken).digest('base64url');
}

function sameTarget(htu: string, url: string): boolean {
  try {
    const claimed = new URL(htu);
    const expected = new URL(url);
    return (
      claimed.origin === expected.origin &&
      claimed.pathname === expected.pathname
    );
  } catch {
    return false;
  }
}
