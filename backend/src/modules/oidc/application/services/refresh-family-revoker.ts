import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';
import { RevokedAccessTokenRepository } from '../../domain/repositories/revoked-access-token.repository.js';

@Injectable()
export class RefreshFamilyRevoker {
  constructor(
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly revokedTokens: RevokedAccessTokenRepository,
    private readonly clock: Clock,
  ) {}

  async revoke(familyId: string): Promise<void> {
    const revoked = await this.refreshTokens.revokeFamily(familyId);
    const now = this.clock.now();

    for (const { realmId, accessTokenId, accessTokenExpiresAt } of revoked) {
      if (
        accessTokenId !== null &&
        accessTokenExpiresAt !== null &&
        accessTokenExpiresAt.getTime() > now.getTime()
      ) {
        await this.revokedTokens.revoke({
          jti: accessTokenId,
          realmId,
          expiresAt: accessTokenExpiresAt,
        });
      }
    }
  }
}
