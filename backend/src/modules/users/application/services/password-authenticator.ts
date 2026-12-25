import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../../../../shared/application/crypto/password-hasher.js';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { PASSWORD_MAX_LENGTH } from '../../../realms/domain/password-policy.js';
import type { User } from '../../domain/entities/user.entity.js';
import { UserRepository } from '../../domain/repositories/user.repository.js';
import { findLoginUser } from './find-login-user.js';
import { LoginAttempts } from './login-attempts.js';

export interface PasswordCredentials {
  identifier: string;
  password: string;
}

@Injectable()
export class PasswordAuthenticator {
  private decoyHash: Promise<string> | null = null;

  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly secretGenerator: SecretGenerator,
    private readonly attempts: LoginAttempts,
  ) {}

  async authenticate(
    realm: Realm,
    { identifier, password }: PasswordCredentials,
  ): Promise<User | null> {
    if (Array.from(password).length > PASSWORD_MAX_LENGTH) {
      return null;
    }

    const user = await findLoginUser(this.users, realm, identifier.trim());
    if (!user) {
      await this.passwordHasher.verify(await this.decoy(), password);
      return null;
    }

    if (!(await this.confirm(realm, user, password)) || !user.enabled) {
      return null;
    }

    if (this.passwordHasher.needsRehash(user.passwordHash)) {
      await this.users.update(user.id, {
        passwordHash: await this.passwordHasher.hash(password),
      });
    }
    return user;
  }

  async confirm(realm: Realm, user: User, password: string): Promise<boolean> {
    if (Array.from(password).length > PASSWORD_MAX_LENGTH) {
      return false;
    }
    const valid = await this.passwordHasher.verify(user.passwordHash, password);
    if (this.attempts.isLocked(realm, user)) {
      return false;
    }
    if (!valid) {
      await this.attempts.failed(realm, user);
    }
    return valid;
  }

  private decoy(): Promise<string> {
    this.decoyHash ??= this.passwordHasher.hash(
      this.secretGenerator.generate(),
    );
    return this.decoyHash;
  }
}
