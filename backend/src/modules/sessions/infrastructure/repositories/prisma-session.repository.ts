import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { Session } from '../../domain/entities/session.entity.js';
import {
  CreateSessionData,
  RenewSessionData,
  SessionRepository,
  UserSession,
} from '../../domain/repositories/session.repository.js';
import { SessionMapper } from '../mappers/session.mapper.js';

@Injectable()
export class PrismaSessionRepository extends SessionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(id: string): Promise<Session | null> {
    const row = await this.prisma.db.session.findUnique({ where: { id } });
    return row ? SessionMapper.toDomain(row) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await this.prisma.db.session.findUnique({
      where: { tokenHash },
    });
    return row ? SessionMapper.toDomain(row) : null;
  }

  async listForUser(realmId: string, userId: string): Promise<UserSession[]> {
    const rows = await this.prisma.db.session.findMany({
      where: { realmId, userId },
      include: {
        refreshTokens: {
          select: { client: { select: { clientId: true } } },
          distinct: ['clientId'],
        },
      },
      orderBy: { lastSeenAt: 'desc' },
    });
    return rows.map(({ refreshTokens, ...row }) => ({
      session: SessionMapper.toDomain(row),
      clientIds: refreshTokens.map((token) => token.client.clientId).sort(),
    }));
  }

  async create(data: CreateSessionData): Promise<Session> {
    const row = await this.prisma.db.session.create({
      data: { ...data, amr: [...data.amr] },
    });
    return SessionMapper.toDomain(row);
  }

  async renew(id: string, data: RenewSessionData): Promise<Session | null> {
    const [row] = await this.prisma.db.session.updateManyAndReturn({
      where: { id },
      data: { ...data, amr: [...data.amr] },
    });
    return row ? SessionMapper.toDomain(row) : null;
  }

  async touch(id: string, lastSeenAt: Date): Promise<void> {
    await this.prisma.db.session.update({
      where: { id },
      data: { lastSeenAt },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.db.session.deleteMany({ where: { id } });
  }

  async deleteForUser(
    realmId: string,
    userId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.db.session.deleteMany({
      where: { id, realmId, userId },
    });
    return count > 0;
  }

  async deleteAllForUser(realmId: string, userId: string): Promise<void> {
    await this.prisma.db.session.deleteMany({ where: { realmId, userId } });
  }

  async deleteOthersForUser(
    realmId: string,
    userId: string,
    keptId: string,
  ): Promise<void> {
    await this.prisma.db.session.deleteMany({
      where: { realmId, userId, id: { not: keptId } },
    });
  }
}
