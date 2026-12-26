import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import { AUDIT_EVENT_TYPES } from '../../domain/audit-event-type.js';
import type { AuditEvent } from '../../domain/entities/audit-event.entity.js';
import {
  AuditEventPage,
  AuditEventQuery,
  AuditEventRepository,
  NewAuditEvent,
} from '../../domain/repositories/audit-event.repository.js';
import { AuditEventMapper } from '../mappers/audit-event.mapper.js';

@Injectable()
export class PrismaAuditEventRepository extends AuditEventRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async append({ details, ...event }: NewAuditEvent): Promise<void> {
    await this.prisma.db.auditEvent.create({
      data: { ...event, details: [...details] },
    });
  }

  async list(
    realmId: string,
    { offset, limit }: AuditEventPage,
    query: AuditEventQuery = {},
  ): Promise<AuditEvent[]> {
    const rows = await this.prisma.db.auditEvent.findMany({
      where: where(realmId, query),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit,
    });
    return rows.map((row) => AuditEventMapper.toDomain(row));
  }

  count(realmId: string, query: AuditEventQuery = {}): Promise<number> {
    return this.prisma.db.auditEvent.count({ where: where(realmId, query) });
  }

  async forgetUser(userId: string): Promise<void> {
    await this.prisma.db.auditEvent.updateMany({
      where: { userId },
      data: { userName: null },
    });
    await this.prisma.db.auditEvent.updateMany({
      where: { OR: [{ actorId: userId }, { userId, actorId: null }] },
      data: { actorName: null, ipAddress: null, userAgent: null },
    });
  }

  async deleteBefore(date: Date): Promise<void> {
    await this.prisma.db.auditEvent.deleteMany({
      where: { createdAt: { lt: date } },
    });
  }
}

function where(
  realmId: string,
  { types = AUDIT_EVENT_TYPES, userId }: AuditEventQuery,
): Prisma.AuditEventWhereInput {
  return {
    realmId,
    type: { in: [...types] },
    ...(userId ? { OR: [{ userId }, { actorId: userId }] } : {}),
  };
}
