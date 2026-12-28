import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service.js';
import {
  AUDIT_EVENT_TYPES,
  type AuditEventType,
} from '../../audit/domain/audit-event-type.js';
import { AuditSource } from '../application/ports/audit-source.js';
import type {
  AuditPosition,
  PendingAuditEvent,
} from '../domain/forwarded-event.js';

const ONLY_ROW = 1;

@Injectable()
export class PrismaAuditSource extends AuditSource {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async position(): Promise<AuditPosition | null> {
    return this.prisma.db.auditForwarding.findUnique({
      where: { id: ONLY_ROW },
      select: { createdAt: true, eventId: true },
    });
  }

  async savePosition(position: AuditPosition): Promise<void> {
    await this.prisma.db.auditForwarding.upsert({
      where: { id: ONLY_ROW },
      create: { id: ONLY_ROW, ...position },
      update: position,
    });
  }

  async after(
    position: AuditPosition | null,
    before: Date,
    limit: number,
  ): Promise<PendingAuditEvent[]> {
    const rows = await this.prisma.db.auditEvent.findMany({
      where: {
        type: { in: [...AUDIT_EVENT_TYPES] },
        createdAt: { lt: before },
        ...(position && {
          OR: [
            { createdAt: { gt: position.createdAt } },
            { createdAt: position.createdAt, id: { gt: position.eventId } },
          ],
        }),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit,
      select: {
        id: true,
        type: true,
        userId: true,
        actorId: true,
        clientId: true,
        createdAt: true,
        realm: { select: { name: true } },
      },
    });
    return rows.map(({ realm, type, ...row }) => ({
      ...row,
      type: type as AuditEventType,
      realm: realm.name,
    }));
  }
}
