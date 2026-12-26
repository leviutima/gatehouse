import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { AuditRecorder } from '../../../audit/application/services/audit-recorder.js';
import type { AuditEventType } from '../../../audit/domain/audit-event-type.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import { findLoginUser } from '../../../users/application/services/find-login-user.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';

export interface AccessContext {
  realm: Realm;
  device: SessionDevice;
  clientId?: string;
}

@Injectable()
export class AccessAudit {
  constructor(
    private readonly recorder: AuditRecorder,
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  record(
    type: AuditEventType,
    { realm, device, clientId }: AccessContext,
    user: User | null,
    details: readonly string[] = [],
  ): Promise<void> {
    return this.recorder.record({
      realmId: realm.id,
      type,
      actorId: user?.id ?? null,
      actorName: user?.username ?? null,
      actorRealm: user ? realm.name : null,
      userId: user?.id ?? null,
      userName: user?.username ?? null,
      clientId: clientId ?? null,
      details,
      ...device,
    });
  }

  async recordById(
    type: AuditEventType,
    context: AccessContext,
    userId: string,
  ): Promise<void> {
    const user = await this.users.findById(context.realm.id, userId);
    if (user) {
      await this.record(type, context, user);
    }
  }

  async passwordFailed(
    context: AccessContext,
    identifier: string,
  ): Promise<void> {
    const user = await findLoginUser(
      this.users,
      context.realm,
      identifier.trim(),
    );
    await this.record('sign_in_failed', context, user, [
      this.reason(context.realm, user),
    ]);
  }

  private reason(realm: Realm, user: User | null): string {
    if (!user) {
      return 'unknown_user';
    }
    if (!user.enabled) {
      return 'disabled';
    }
    return realm.loginLockout && user.isLockedAt(this.clock.now())
      ? 'locked'
      : 'wrong_password';
  }
}
