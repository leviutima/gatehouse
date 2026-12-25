import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { PasswordResetToken } from '../../domain/entities/password-reset-token.entity.js';
import {
  IssuePasswordResetTokenData,
  PasswordResetTokenRepository,
} from '../../domain/repositories/password-reset-token.repository.js';
import { PasswordResetTokenMapper } from '../mappers/password-reset-token.mapper.js';

@Injectable()
export class PrismaPasswordResetTokenRepository extends PasswordResetTokenRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async issue(
    data: IssuePasswordResetTokenData,
    replaceIfCreatedBy: Date,
  ): Promise<boolean> {
    const { userId, ...rest } = data;
    const replaced = await this.prisma.db.passwordResetToken.updateMany({
      where: { userId, createdAt: { lte: replaceIfCreatedBy } },
      data: rest,
    });
    if (replaced.count > 0) {
      return true;
    }
    const created = await this.prisma.db.passwordResetToken.createMany({
      data: [data],
      skipDuplicates: true,
    });
    return created.count > 0;
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    const row = await this.prisma.db.passwordResetToken.findUnique({
      where: { tokenHash },
    });
    return row ? PasswordResetTokenMapper.toDomain(row) : null;
  }

  async consume(id: string): Promise<boolean> {
    const { count } = await this.prisma.db.passwordResetToken.deleteMany({
      where: { id },
    });
    return count === 1;
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.db.passwordResetToken.deleteMany({
      where: { expiresAt: { lte: now } },
    });
  }
}
