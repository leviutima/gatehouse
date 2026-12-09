import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PresentedToken,
  TokenVerification,
  TokenVerifier,
} from '../../../shared/application/auth/token-verifier.js';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { DpopNonces } from '../../dpop/application/dpop-nonces.js';
import { DpopProofVerifier } from '../../dpop/application/services/dpop-proof-verifier.js';
import { AccessTokenReader } from '../application/access-token-reader.js';
import { AccessTokenActivity } from '../application/services/access-token-activity.js';

@Injectable()
export class RealmAccessTokenVerifier extends TokenVerifier {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly reader: AccessTokenReader,
    private readonly activity: AccessTokenActivity,
    private readonly dpopProofs: DpopProofVerifier,
    private readonly dpopNonces: DpopNonces,
    config: ConfigService<Env, true>,
  ) {
    super();
    this.publicBaseUrl = config.get('GATEHOUSE_ISSUER', { infer: true });
  }

  async verify({
    scheme,
    token,
    dpopProof,
    method,
    path,
  }: PresentedToken): Promise<TokenVerification> {
    const nonce =
      scheme === 'DPoP' ? { dpopNonce: this.dpopNonces.issue() } : {};
    const read = await this.reader.read(token);
    if (!read || !(await this.activity.isActive(read))) {
      return { ...nonce, ...invalidToken('Invalid or expired token') };
    }
    if (scheme === 'Bearer' && read.dpopJkt !== undefined) {
      return invalidToken('This token is bound to a DPoP key');
    }
    if (scheme === 'DPoP') {
      if (read.dpopJkt === undefined) {
        return {
          ...nonce,
          ...invalidToken('This token is not bound to a key'),
        };
      }
      const proof = await this.dpopProofs.verify({
        proof: dpopProof,
        method,
        url: `${this.publicBaseUrl}${path}`,
        accessToken: token,
      });
      if (!proof.valid) {
        return {
          ...nonce,
          valid: false,
          error: proof.error,
          description: proof.description,
        };
      }
      if (proof.jkt !== read.dpopJkt) {
        return {
          ...nonce,
          valid: false,
          error: 'invalid_dpop_proof',
          description: 'The DPoP proof was signed by another key',
        };
      }
    }

    return {
      ...nonce,
      valid: true,
      principal: {
        subject: read.subject,
        realm: read.realm.name,
        clientId: read.clientId,
        scopes: read.scopes,
        ...(read.sessionId === undefined ? {} : { sessionId: read.sessionId }),
      },
    };
  }
}

function invalidToken(description: string): TokenVerification {
  return { valid: false, error: 'invalid_token', description };
}
