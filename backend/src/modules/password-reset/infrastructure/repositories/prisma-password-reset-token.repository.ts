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

  async issue(data: IssuePasswordResetTokenData): Promise<PasswordResetToken> {
    const { userId, ...rest } = data;
    const row = await this.prisma.db.passwordResetToken.upsert({
      where: { userId },
      create: data,
      update: { ...rest, createdAt: new Date() },
    });
    return PasswordResetTokenMapper.toDomain(row);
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
