import { Injectable } from '@nestjs/common';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import { PasswordAuthenticator } from '../../../users/application/services/password-authenticator.js';
import { AccountLockedError } from '../../domain/errors/account-locked.error.js';
import { WrongPasswordError } from '../../domain/errors/wrong-password.error.js';
import type { Account } from './account-finder.js';

@Injectable()
export class CurrentPassword {
  constructor(
    private readonly authenticator: PasswordAuthenticator,
    private readonly attempts: LoginAttempts,
  ) {}

  async assertCorrect(
    { realm, user }: Account,
    password: string,
  ): Promise<void> {
    if (this.attempts.isLocked(realm, user)) {
      throw new AccountLockedError();
    }
    if (!(await this.authenticator.confirm(realm, user, password))) {
      throw new WrongPasswordError();
    }
  }
}
