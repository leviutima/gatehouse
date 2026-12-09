import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/application/time/clock.js';
import { RealmRepository } from '../../realms/domain/repositories/realm.repository.js';
import { JwtVerifier } from '../../signing-keys/application/jwt-verifier.js';
import { SigningKeyRepository } from '../../signing-keys/domain/repositories/signing-key.repository.js';
import {
  AccessTokenReader,
  ReadAccessToken,
} from '../application/access-token-reader.js';
import { RealmIssuer } from '../application/realm-issuer.js';
import { ACCESS_TOKEN_TYPE } from '../application/services/access-token-issuer.js';

@Injectable()
export class JwtAccessTokenReader extends AccessTokenReader {
  constructor(
    private readonly realmIssuer: RealmIssuer,
    private readonly realmRepository: RealmRepository,
    private readonly signingKeyRepository: SigningKeyRepository,
    private readonly jwtVerifier: JwtVerifier,
    private readonly clock: Clock,
  ) {
    super();
  }

  async read(token: string): Promise<ReadAccessToken | null> {
    const unverified = this.jwtVerifier.decode(token);
    const issuer = unverified?.claims.iss;
    if (!unverified?.kid || typeof issuer !== 'string') {
      return null;
    }

    const realmName = this.realmIssuer.realmNameOf(issuer);
    const realm = realmName
      ? await this.realmRepository.findByName(realmName)
      : null;
    if (!realm?.enabled) {
      return null;
    }

    const keys = await this.signingKeyRepository.findPublished(
      realm.id,
      this.clock.now(),
    );
    const key = keys.find(({ kid }) => kid === unverified.kid);
    if (!key) {
      return null;
    }

    const claims = await this.jwtVerifier.verify({
      token,
      publicJwk: key.publicJwk,
      algorithm: key.algorithm,
      typ: ACCESS_TOKEN_TYPE,
      issuer,
      audience: issuer,
      currentDate: this.clock.now(),
    });
    const sessionId = claims?.sid;
    const dpopJkt = boundKeyOf(claims?.cnf);
    if (
      typeof claims?.sub !== 'string' ||
      typeof claims.client_id !== 'string' ||
      typeof claims.jti !== 'string' ||
      typeof claims.iat !== 'number' ||
      typeof claims.exp !== 'number' ||
      (sessionId !== undefined && typeof sessionId !== 'string') ||
      dpopJkt === null
    ) {
      return null;
    }

    return {
      realm,
      tokenId: claims.jti,
      subject: claims.sub,
      clientId: claims.client_id,
      issuedAt: new Date(claims.iat * 1000),
      expiresAt: new Date(claims.exp * 1000),
      scopes:
        typeof claims.scope === 'string'
          ? claims.scope.split(' ').filter(Boolean)
          : [],
      ...(sessionId === undefined ? {} : { sessionId }),
      ...(dpopJkt === undefined ? {} : { dpopJkt }),
      claims,
    };
  }
}

function boundKeyOf(cnf: unknown): string | undefined | null {
  if (cnf === undefined) {
    return undefined;
  }
  const jkt =
    typeof cnf === 'object' && cnf !== null
      ? (cnf as Record<string, unknown>).jkt
      : undefined;
  return typeof jkt === 'string' ? jkt : null;
}
