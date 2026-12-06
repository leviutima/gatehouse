export interface RevokedAccessTokenData {
  jti: string;
  realmId: string;
  expiresAt: Date;
}

export abstract class RevokedAccessTokenRepository {
  abstract revoke(data: RevokedAccessTokenData): Promise<void>;
  abstract isRevoked(jti: string): Promise<boolean>;
  abstract deleteExpired(now: Date): Promise<void>;
}
