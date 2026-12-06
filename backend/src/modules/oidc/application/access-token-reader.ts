import type { Realm } from '../../realms/domain/entities/realm.entity.js';
import type { JwtClaims } from '../../signing-keys/application/jwt-signer.js';

export interface ReadAccessToken {
  realm: Realm;
  tokenId: string;
  subject: string;
  clientId: string;
  issuedAt: Date;
  expiresAt: Date;
  scopes: string[];
  sessionId?: string;
  dpopJkt?: string;
  claims: Readonly<JwtClaims>;
}

export abstract class AccessTokenReader {
  abstract read(token: string): Promise<ReadAccessToken | null>;
}
