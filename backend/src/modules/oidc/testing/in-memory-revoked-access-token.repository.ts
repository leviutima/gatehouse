import {
  RevokedAccessTokenData,
  RevokedAccessTokenRepository,
} from '../domain/repositories/revoked-access-token.repository.js';

export class InMemoryRevokedAccessTokenRepository extends RevokedAccessTokenRepository {
  readonly revoked: RevokedAccessTokenData[] = [];

  revoke(data: RevokedAccessTokenData): Promise<void> {
    if (!this.revoked.some(({ jti }) => jti === data.jti)) {
      this.revoked.push({ ...data });
    }
    return Promise.resolve();
  }

  isRevoked(jti: string): Promise<boolean> {
    return Promise.resolve(this.revoked.some((token) => token.jti === jti));
  }

  deleteExpired(now: Date): Promise<void> {
    const alive = this.revoked.filter(
      ({ expiresAt }) => expiresAt.getTime() > now.getTime(),
    );
    this.revoked.splice(0, this.revoked.length, ...alive);
    return Promise.resolve();
  }
}
