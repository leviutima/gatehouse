import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import {
  auditTypesOf,
  type AuditCategory,
} from '../../domain/audit-event-type.js';
import type { AuditEvent } from '../../domain/entities/audit-event.entity.js';
import {
  AuditEventPage,
  AuditEventRepository,
} from '../../domain/repositories/audit-event.repository.js';

export interface ListAuditEventsInput extends AuditEventPage {
  realmName: string;
  category?: AuditCategory;
  userId?: string;
}

export interface AuditEventList {
  events: AuditEvent[];
  total: number;
}

@Injectable()
export class ListAuditEventsUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly events: AuditEventRepository,
  ) {}

  async execute({
    realmName,
    offset,
    limit,
    category,
    userId,
  }: ListAuditEventsInput): Promise<AuditEventList> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    const query = {
      types: category ? auditTypesOf(category) : undefined,
      userId,
    };
    const [events, total] = await Promise.all([
      this.events.list(realm.id, { offset, limit }, query),
      this.events.count(realm.id, query),
    ]);
    return { events, total };
  }
}
