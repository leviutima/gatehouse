import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import {
  RevokedAccessTokenData,
  RevokedAccessTokenRepository,
} from '../../domain/repositories/revoked-access-token.repository.js';

@Injectable()
export class PrismaRevokedAccessTokenRepository extends RevokedAccessTokenRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async revoke(data: RevokedAccessTokenData): Promise<void> {
    await this.prisma.db.revokedAccessToken.upsert({
      where: { jti: data.jti },
      create: data,
      update: {},
    });
  }

  async isRevoked(jti: string): Promise<boolean> {
    const row = await this.prisma.db.revokedAccessToken.findUnique({
      where: { jti },
      select: { jti: true },
    });
    return row !== null;
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.db.revokedAccessToken.deleteMany({
      where: { expiresAt: { lte: now } },
    });
  }
}
