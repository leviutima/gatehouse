import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import { RecoveryCodeRepository } from '../../domain/repositories/recovery-code.repository.js';

@Injectable()
export class PrismaRecoveryCodeRepository extends RecoveryCodeRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async replaceAll(
    realmId: string,
    userId: string,
    codeHashes: readonly string[],
  ): Promise<void> {
    await this.prisma.db.recoveryCode.deleteMany({ where: { userId } });
    await this.prisma.db.recoveryCode.createMany({
      data: codeHashes.map((codeHash) => ({ realmId, userId, codeHash })),
    });
  }

  async consume(userId: string, codeHash: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.db.recoveryCode.updateMany({
      where: { userId, codeHash, usedAt: null },
      data: { usedAt: now },
    });
    return count === 1;
  }

  countUnused(userId: string): Promise<number> {
    return this.prisma.db.recoveryCode.count({
      where: { userId, usedAt: null },
    });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.db.recoveryCode.deleteMany({ where: { userId } });
  }
}
