import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../../../shared/application/crypto/password-hasher.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { CurrentPassword } from '../services/current-password.js';

export interface ChangeOwnPasswordInput {
  currentPassword: string;
  newPassword: string;
}

@Injectable()
export class ChangeOwnPasswordUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly currentPassword: CurrentPassword,
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly attempts: LoginAttempts,
    private readonly passwordHasher: PasswordHasher,
    private readonly transactions: TransactionManager,
  ) {}

  async execute(
    holder: AccountHolder,
    { currentPassword, newPassword }: ChangeOwnPasswordInput,
  ): Promise<void> {
    const account = await this.finder.find(holder);
    const { realm, user } = account;
    realm.passwordPolicy.assertAllowed(newPassword);
    await this.currentPassword.assertCorrect(account, currentPassword);
    const passwordHash = await this.passwordHasher.hash(newPassword);
    await this.transactions.run(async () => {
      await this.users.update(user.id, { passwordHash });
      await this.attempts.succeeded(user);
      await this.sessions.deleteOthersForUser(
        realm.id,
        user.id,
        holder.sessionId,
      );
    });
  }
}
