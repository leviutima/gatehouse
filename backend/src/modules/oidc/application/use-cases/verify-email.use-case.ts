import { Injectable, Logger } from '@nestjs/common';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { EmailVerificationToken } from '../../../email-verification/domain/entities/email-verification-token.entity.js';
import { EmailVerificationTokenRepository } from '../../../email-verification/domain/repositories/email-verification-token.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserAlreadyExistsError } from '../../../users/domain/errors/user-already-exists.error.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { EmailVerificationMailer } from '../email-verification-mailer.js';
import type { UiLocale } from '../ui-locales.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import { AccessAudit } from '../services/access-audit.js';

export interface VerifyEmailInput {
  realmName: string;
  token: string;
}

export interface ConfirmEmailInput extends VerifyEmailInput {
  locale: UiLocale;
  device: SessionDevice;
}

interface ValidVerification {
  realm: Realm;
  user: User;
  verification: EmailVerificationToken;
}

export type VerifyEmailCheck =
  { kind: 'invalid' } | { kind: 'valid'; realm: Realm; email: string };

export type VerifyEmailOutcome =
  | { kind: 'invalid' }
  | { kind: 'done'; realm: Realm; returnTo: string; changed: boolean };

@Injectable()
export class VerifyEmailUseCase {
  private readonly logger = new Logger(VerifyEmailUseCase.name);

  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
    private readonly tokens: EmailVerificationTokenRepository,
    private readonly mailer: EmailVerificationMailer,
    private readonly secretHasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
    private readonly audit: AccessAudit,
  ) {}

  async check({
    realmName,
    token,
  }: VerifyEmailInput): Promise<VerifyEmailCheck> {
    const valid = await this.find(realmName, token);
    return valid
      ? { kind: 'valid', realm: valid.realm, email: valid.verification.email }
      : { kind: 'invalid' };
  }

  async execute({
    realmName,
    token,
    locale,
    device,
  }: ConfirmEmailInput): Promise<VerifyEmailOutcome> {
    const valid = await this.find(realmName, token);
    if (!valid) {
      return { kind: 'invalid' };
    }
    const { realm, user, verification } = valid;
    if (!(await this.apply(valid))) {
      return { kind: 'invalid' };
    }
    const changed = verification.replacesEmail !== null;
    await this.audit.record(
      changed ? 'email_changed' : 'email_verified',
      { realm, device },
      user,
    );
    if (changed) {
      this.notifyPreviousEmail(valid, locale);
    }
    return { kind: 'done', realm, returnTo: verification.returnTo, changed };
  }

  private async apply({
    realm,
    user,
    verification,
  }: ValidVerification): Promise<boolean> {
    try {
      return await this.transactions.run(async () => {
        if (!(await this.tokens.consume(verification.id))) {
          return false;
        }
        if (verification.replacesEmail === null) {
          await this.users.update(user.id, { emailVerified: true });
        } else {
          const { email } = verification;
          await this.users.changeEmail(user.id, {
            email,
            ...(realm.usesEmailAsUsername ? { username: email } : {}),
          });
        }
        return true;
      });
    } catch (error) {
      if (error instanceof UserAlreadyExistsError) {
        return false;
      }
      throw error;
    }
  }

  private notifyPreviousEmail(
    { realm, user, verification }: ValidVerification,
    locale: UiLocale,
  ): void {
    if (!user.emailVerified) {
      return;
    }
    this.mailer
      .sendChanged({
        to: user.email,
        locale,
        realmDisplayName: realm.displayName,
        username: user.username,
        accountUrl: verification.returnTo,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Could not tell user ${user.id} about the new email`,
          error instanceof Error ? error.stack : String(error),
        );
      });
  }

  private async find(
    realmName: string,
    token: string,
  ): Promise<ValidVerification | null> {
    if (!token) {
      return null;
    }
    const realm = await this.realms.findByName(realmName);
    if (!realm?.enabled) {
      return null;
    }
    const verification = await this.tokens.findByTokenHash(
      this.secretHasher.hash(token),
    );
    if (
      !verification ||
      verification.realmId !== realm.id ||
      verification.isExpiredAt(this.clock.now())
    ) {
      return null;
    }
    const user = await this.users.findById(realm.id, verification.userId);
    if (
      !user?.enabled ||
      user.isAnonymized ||
      !verification.isFor(user.email)
    ) {
      return null;
    }
    const owner = await this.users.findByEmail(realm.id, verification.email);
    if (owner && owner.id !== user.id) {
      return null;
    }
    return { realm, user, verification };
  }
}
