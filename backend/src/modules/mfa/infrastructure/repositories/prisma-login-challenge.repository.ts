import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { LoginChallenge } from '../../domain/entities/login-challenge.entity.js';
import {
  CreateLoginChallengeData,
  LoginChallengeRepository,
} from '../../domain/repositories/login-challenge.repository.js';
import { LoginChallengeMapper } from '../mappers/login-challenge.mapper.js';

@Injectable()
export class PrismaLoginChallengeRepository extends LoginChallengeRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create(data: CreateLoginChallengeData): Promise<LoginChallenge> {
    const row = await this.prisma.db.loginChallenge.create({ data });
    return LoginChallengeMapper.toDomain(row);
  }

  async findByTokenHash(tokenHash: string): Promise<LoginChallenge | null> {
    const row = await this.prisma.db.loginChallenge.findUnique({
      where: { tokenHash },
    });
    return row ? LoginChallengeMapper.toDomain(row) : null;
  }

  async recordAttempt(id: string): Promise<number> {
    const rows = await this.prisma.db.$queryRaw<{ attempts: number }[]>`
      UPDATE login_challenges SET attempts = attempts + 1
      WHERE id = ${id}::uuid
      RETURNING attempts
    `;
    return rows[0]?.attempts ?? Number.POSITIVE_INFINITY;
  }

  async markVerified(id: string, at: Date): Promise<void> {
    await this.prisma.db.loginChallenge.updateMany({
      where: { id },
      data: { verifiedAt: at },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.db.loginChallenge.deleteMany({ where: { id } });
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.db.loginChallenge.deleteMany({
      where: { expiresAt: { lte: now } },
    });
  }
}
