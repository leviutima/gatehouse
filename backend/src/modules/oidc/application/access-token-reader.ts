import type { Realm } from '../../realms/domain/entities/realm.entity.js';

export interface ReadAccessToken {
  realm: Realm;
  tokenId: string;
  subject: string;
  clientId: string;
  issuedAt: Date;
  expiresAt: Date;
  scopes: string[];
  sessionId?: string;
}

export abstract class AccessTokenReader {
  abstract read(token: string): Promise<ReadAccessToken | null>;
}
