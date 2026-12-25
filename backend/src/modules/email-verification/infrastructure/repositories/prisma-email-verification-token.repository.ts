import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { EmailVerificationToken } from '../../domain/entities/email-verification-token.entity.js';
import {
  IssueEmailVerificationTokenData,
  EmailVerificationTokenRepository,
} from '../../domain/repositories/email-verification-token.repository.js';
import { EmailVerificationTokenMapper } from '../mappers/email-verification-token.mapper.js';

@Injectable()
export class PrismaEmailVerificationTokenRepository extends EmailVerificationTokenRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async issue(
    data: IssueEmailVerificationTokenData,
    replaceIfCreatedBy: Date,
  ): Promise<boolean> {
    const { userId, ...rest } = data;
    const replaced = await this.prisma.db.emailVerificationToken.updateMany({
      where: { userId, createdAt: { lte: replaceIfCreatedBy } },
      data: rest,
    });
    if (replaced.count > 0) {
      return true;
    }
    const created = await this.prisma.db.emailVerificationToken.createMany({
      data: [data],
      skipDuplicates: true,
    });
    return created.count > 0;
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<EmailVerificationToken | null> {
    const row = await this.prisma.db.emailVerificationToken.findUnique({
      where: { tokenHash },
    });
    return row ? EmailVerificationTokenMapper.toDomain(row) : null;
  }

  async consume(id: string): Promise<boolean> {
    const { count } = await this.prisma.db.emailVerificationToken.deleteMany({
      where: { id },
    });
    return count === 1;
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.db.emailVerificationToken.deleteMany({
      where: { expiresAt: { lte: now } },
    });
  }
}
