import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { User } from '../../domain/entities/user.entity.js';
import { UserRepository } from '../../domain/repositories/user.repository.js';

@Injectable()
export class LoginAttempts {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  isLocked(realm: Realm, user: User): boolean {
    return realm.loginLockout !== null && user.isLockedAt(this.clock.now());
  }

  async failed(realm: Realm, user: User): Promise<void> {
    const lockout = realm.loginLockout;
    if (lockout) {
      await this.users.recordLoginFailure(user.id, lockout, this.clock.now());
    }
  }

  async succeeded(user: User): Promise<void> {
    if (user.loginFailures > 0 || user.lockedUntil) {
      await this.users.clearLoginFailures(user.id);
    }
  }
}
