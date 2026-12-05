import { createHash, randomUUID } from 'node:crypto';
import {
  calculateJwkThumbprint,
  exportJWK,
  generateKeyPair,
  SignJWT,
} from 'jose';
import type { CryptoKey, JWK, JWTPayload } from 'jose';

export interface DpopProofOptions {
  method: string;
  url: string;
  nonce?: string;
  accessToken?: string;
  issuedAt?: Date;
  jti?: string;
  claims?: JWTPayload;
  header?: Record<string, unknown>;
}

export class DpopTestKey {
  private constructor(
    private readonly privateKey: CryptoKey,
    readonly publicJwk: JWK,
    readonly thumbprint: string,
  ) {}

  static async generate(): Promise<DpopTestKey> {
    const { privateKey, publicKey } = await generateKeyPair('ES256', {
      extractable: true,
    });
    const publicJwk = await exportJWK(publicKey);
    return new DpopTestKey(
      privateKey,
      publicJwk,
      await calculateJwkThumbprint(publicJwk, 'sha256'),
    );
  }

  proof({
    method,
    url,
    nonce,
    accessToken,
    issuedAt = new Date(),
    jti = randomUUID(),
    claims = {},
    header = {},
  }: DpopProofOptions): Promise<string> {
    return new SignJWT({
      jti,
      htm: method,
      htu: url,
      iat: Math.floor(issuedAt.getTime() / 1000),
      ...(nonce === undefined ? {} : { nonce }),
      ...(accessToken === undefined
        ? {}
        : {
            ath: createHash('sha256').update(accessToken).digest('base64url'),
          }),
      ...claims,
    })
      .setProtectedHeader({
        alg: 'ES256',
        typ: 'dpop+jwt',
        jwk: this.publicJwk,
        ...header,
      })
      .sign(this.privateKey);
  }
}
