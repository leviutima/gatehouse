import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../../../shared/application/crypto/password-hasher.js';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { PasswordResetToken } from '../../../password-reset/domain/entities/password-reset-token.entity.js';
import { PasswordResetTokenRepository } from '../../../password-reset/domain/repositories/password-reset-token.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { WeakPasswordError } from '../../../realms/domain/errors/weak-password.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import { AccessAudit } from '../services/access-audit.js';

export interface ResetPasswordInput {
  realmName: string;
  token: string;
  password: string;
  confirmation: string;
  device: SessionDevice;
}

export type ResetPasswordCheck =
  { kind: 'invalid' } | { kind: 'valid'; realm: Realm };

export type ResetPasswordOutcome =
  | { kind: 'invalid' }
  | { kind: 'mismatch'; realm: Realm }
  | { kind: 'weak_password'; realm: Realm }
  | { kind: 'done'; realm: Realm; returnTo: string | null };

interface ValidReset {
  realm: Realm;
  user: User;
  reset: PasswordResetToken;
}

@Injectable()
export class ResetPasswordUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
    private readonly tokens: PasswordResetTokenRepository,
    private readonly sessions: SessionRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly secretHasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
    private readonly audit: AccessAudit,
  ) {}

  async check(realmName: string, token: string): Promise<ResetPasswordCheck> {
    const valid = await this.find(realmName, token);
    return valid ? { kind: 'valid', realm: valid.realm } : { kind: 'invalid' };
  }

  async execute({
    realmName,
    token,
    password,
    confirmation,
    device,
  }: ResetPasswordInput): Promise<ResetPasswordOutcome> {
    const valid = await this.find(realmName, token);
    if (!valid) {
      return { kind: 'invalid' };
    }
    const { realm, user, reset } = valid;

    if (password !== confirmation) {
      return { kind: 'mismatch', realm };
    }
    try {
      realm.passwordPolicy.assertAllowed(password);
    } catch (error) {
      if (error instanceof WeakPasswordError) {
        return { kind: 'weak_password', realm };
      }
      throw error;
    }

    const passwordHash = await this.passwordHasher.hash(password);
    const consumed = await this.transactions.run(async () => {
      if (!(await this.tokens.consume(reset.id))) {
        return false;
      }
      await this.users.update(user.id, { passwordHash });
      await this.users.clearLoginFailures(user.id);
      await this.sessions.deleteAllForUser(realm.id, user.id);
      return true;
    });
    if (!consumed) {
      return { kind: 'invalid' };
    }
    await this.audit.record('password_reset', { realm, device }, user);
    return { kind: 'done', realm, returnTo: reset.returnTo };
  }

  private async find(
    realmName: string,
    token: string,
  ): Promise<ValidReset | null> {
    if (!token) {
      return null;
    }
    const realm = await this.realms.findByName(realmName);
    if (!realm?.enabled) {
      return null;
    }
    const reset = await this.tokens.findByTokenHash(
      this.secretHasher.hash(token),
    );
    if (
      !reset ||
      reset.realmId !== realm.id ||
      reset.isExpiredAt(this.clock.now())
    ) {
      return null;
    }
    const user = await this.users.findById(realm.id, reset.userId);
    if (!user?.enabled || user.isAnonymized) {
      return null;
    }
    return { realm, user, reset };
  }
}
