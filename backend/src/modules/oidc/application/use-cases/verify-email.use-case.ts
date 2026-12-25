import { Injectable } from '@nestjs/common';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { EmailVerificationToken } from '../../../email-verification/domain/entities/email-verification-token.entity.js';
import { EmailVerificationTokenRepository } from '../../../email-verification/domain/repositories/email-verification-token.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';

export interface VerifyEmailInput {
  realmName: string;
  token: string;
}

export type VerifyEmailCheck =
  { kind: 'invalid' } | { kind: 'valid'; realm: Realm; email: string };

export type VerifyEmailOutcome =
  { kind: 'invalid' } | { kind: 'done'; realm: Realm; returnTo: string };

@Injectable()
export class VerifyEmailUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
    private readonly tokens: EmailVerificationTokenRepository,
    private readonly secretHasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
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
  }: VerifyEmailInput): Promise<VerifyEmailOutcome> {
    const valid = await this.find(realmName, token);
    if (!valid) {
      return { kind: 'invalid' };
    }
    const { realm, verification } = valid;
    const consumed = await this.transactions.run(async () => {
      if (!(await this.tokens.consume(verification.id))) {
        return false;
      }
      await this.users.update(verification.userId, { emailVerified: true });
      return true;
    });
    return consumed
      ? { kind: 'done', realm, returnTo: verification.returnTo }
      : { kind: 'invalid' };
  }

  private async find(
    realmName: string,
    token: string,
  ): Promise<{ realm: Realm; verification: EmailVerificationToken } | null> {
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
      user.email.toLowerCase() !== verification.email.toLowerCase()
    ) {
      return null;
    }
    return { realm, verification };
  }
}
