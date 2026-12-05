import { Injectable } from '@nestjs/common';
import {
  calculateJwkThumbprint,
  decodeProtectedHeader,
  errors,
  importJWK,
  jwtVerify,
} from 'jose';
import type { JWK } from 'jose';
import {
  DpopProofReader,
  ReadDpopProof,
} from '../../application/dpop-proof-reader.js';

export const DPOP_PROOF_TYPE = 'dpop+jwt';
export const DPOP_SIGNING_ALGORITHMS = ['ES256'] as const;

@Injectable()
export class JoseDpopProofReader extends DpopProofReader {
  async read(proof: string): Promise<ReadDpopProof | null> {
    try {
      const { jwk } = decodeProtectedHeader(proof);
      if (!isPublicJwk(jwk)) {
        return null;
      }
      const key = await importJWK(jwk, DPOP_SIGNING_ALGORITHMS[0]);
      const { payload } = await jwtVerify(proof, key, {
        algorithms: [...DPOP_SIGNING_ALGORITHMS],
        typ: DPOP_PROOF_TYPE,
      });
      const { jti, htm, htu, iat, ath, nonce } = payload;
      if (
        typeof jti !== 'string' ||
        typeof htm !== 'string' ||
        typeof htu !== 'string' ||
        typeof iat !== 'number' ||
        (ath !== undefined && typeof ath !== 'string') ||
        (nonce !== undefined && typeof nonce !== 'string')
      ) {
        return null;
      }
      return {
        jkt: await calculateJwkThumbprint(jwk, 'sha256'),
        jti,
        htm,
        htu,
        issuedAt: new Date(iat * 1000),
        ...(ath === undefined ? {} : { ath }),
        ...(nonce === undefined ? {} : { nonce }),
      };
    } catch (error) {
      if (error instanceof errors.JOSEError || error instanceof TypeError) {
        return null;
      }
      throw error;
    }
  }
}

function isPublicJwk(jwk: JWK | undefined): jwk is JWK {
  return (
    jwk !== undefined &&
    jwk.kty === 'EC' &&
    jwk.crv === 'P-256' &&
    jwk.d === undefined
  );
}
