import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { concatMap, type Observable } from 'rxjs';
import { z } from 'zod';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import type { AuthenticatedRequest } from '../../../../shared/presentation/http/authenticated-request.js';
import { ClientRepository } from '../../../clients/domain/repositories/client.repository.js';
import { MASTER_REALM_NAME } from '../../../realms/domain/entities/realm.entity.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { requestDevice } from '../../../sessions/presentation/http/request-device.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import {
  AuditRecorder,
  type AuditEntry,
} from '../../application/services/audit-recorder.js';
import {
  auditCategoryOf,
  type AuditEventType,
} from '../../domain/audit-event-type.js';
import { AUDITED_KEY } from '../decorators/audited.key.js';

const ERASES_USER: readonly AuditEventType[] = [
  'user_anonymized',
  'user_deleted',
];
const uuid = z.uuid();

type Body = Record<string, unknown>;

interface Pending {
  entry: AuditEntry;
  before: Body;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly recorder: AuditRecorder,
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
    private readonly clients: ClientRepository,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const type = this.reflector.get<AuditEventType>(
      AUDITED_KEY,
      context.getHandler(),
    );
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const pending = await this.prepare(type, request);

    return next.handle().pipe(
      concatMap(async (result: unknown) => {
        if (pending) {
          await this.save(pending, request, asBody(result));
        }
        return result;
      }),
    );
  }

  private async prepare(
    type: AuditEventType,
    request: AuthenticatedRequest,
  ): Promise<Pending | null> {
    const { principal } = request;
    if (!principal) {
      return null;
    }
    const params = request.params as Record<string, string | undefined>;
    const ownsRealm = type !== 'realm_created' && type !== 'realm_deleted';
    const realm = await this.realms.findByName(
      ownsRealm ? (params.realm ?? MASTER_REALM_NAME) : MASTER_REALM_NAME,
    );
    if (!realm) {
      return null;
    }
    const actor = await this.actor(principal);
    const userId =
      params.userId ??
      (auditCategoryOf(type) === 'account' ? principal.subject : undefined);
    const user =
      userId && uuid.safeParse(userId).success
        ? await this.users.findById(realm.id, userId)
        : null;

    const client =
      type === 'client_updated' && params.clientId
        ? await this.clients.findByClientId(realm.id, params.clientId)
        : null;

    return {
      entry: {
        realmId: realm.id,
        type,
        ...actor,
        userId: user?.id ?? null,
        userName: user?.username ?? null,
        subject: subjectOf(type, params),
        ...requestDevice(request),
      },
      before: asBody(client ?? user ?? realm),
    };
  }

  private async save(
    { entry, before }: Pending,
    request: AuthenticatedRequest,
    result: Body,
  ): Promise<void> {
    if (ERASES_USER.includes(entry.type)) {
      if (entry.userId) {
        await this.recorder.forgetUser(entry.userId);
      }
      return this.recorder.record({ ...entry, userName: null });
    }
    if (request.method !== 'PATCH') {
      return this.recorder.record({ ...entry, ...createdBy(entry, result) });
    }
    const details = Object.keys(asBody(request.body)).filter(
      (field) =>
        Object.hasOwn(result, field) &&
        JSON.stringify(result[field]) !== JSON.stringify(before[field]),
    );
    if (details.length > 0) {
      await this.recorder.record({ ...entry, details });
    }
  }

  private async actor(
    principal: Principal,
  ): Promise<Pick<AuditEntry, 'actorId' | 'actorName' | 'actorRealm'>> {
    const realm = await this.realms.findByName(principal.realm);
    const user =
      realm && uuid.safeParse(principal.subject).success
        ? await this.users.findById(realm.id, principal.subject)
        : null;
    return {
      actorId: user?.id ?? null,
      actorName: user?.username ?? principal.clientId,
      actorRealm: principal.realm,
    };
  }
}

function subjectOf(
  type: AuditEventType,
  { realm, clientId, roleName, kid }: Record<string, string | undefined>,
): string | null {
  if (type.startsWith('realm_')) {
    return realm ?? null;
  }
  if (roleName) {
    return clientId ? `${clientId}/${roleName}` : roleName;
  }
  return clientId ?? kid ?? null;
}

function createdBy(
  { type, subject }: AuditEntry,
  result: Body,
): Partial<AuditEntry> {
  switch (type) {
    case 'user_created':
      return { userId: text(result.id), userName: text(result.username) };
    case 'role_created':
      return {
        subject: [subject, text(result.name)].filter(Boolean).join('/'),
      };
    case 'client_created':
      return { subject: text(result.clientId) };
    case 'realm_created':
      return { subject: text(result.name) };
    case 'signing_key_rotated':
      return { subject: text(result.kid) };
    default:
      return {};
  }
}

function asBody(value: unknown): Body {
  return typeof value === 'object' && value !== null ? (value as Body) : {};
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}
