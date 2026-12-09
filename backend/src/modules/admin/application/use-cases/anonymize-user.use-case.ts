import { Injectable } from '@nestjs/common';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { PasswordHasher } from '../../../../shared/application/crypto/password-hasher.js';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserAnonymizedError } from '../../../users/domain/errors/user-anonymized.error.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';
import { UserRemovalGuard } from '../services/user-removal-guard.js';

export interface AnonymizeUserInput {
  realmName: string;
  userId: string;
  actor: Principal;
}

export const ANONYMIZED_EMAIL_DOMAIN = 'anonymized.invalid';

@Injectable()
export class AnonymizeUserUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly users: UserRepository,
    private readonly guard: UserRemovalGuard,
    private readonly passwordHasher: PasswordHasher,
    private readonly secretGenerator: SecretGenerator,
    private readonly clock: Clock,
  ) {}

  async execute({
    realmName,
    userId,
    actor,
  }: AnonymizeUserInput): Promise<User> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.user(realm, userId);
    if (user.isAnonymized) {
      throw new UserAnonymizedError(user.id);
    }
    await this.guard.assertRemovable(realm, user, actor);
    return this.users.anonymize(user.id, {
      username: `anonymized-${user.id}`,
      email: `${user.id}@${ANONYMIZED_EMAIL_DOMAIN}`,
      passwordHash: await this.passwordHasher.hash(
        this.secretGenerator.generate(),
      ),
      anonymizedAt: this.clock.now(),
    });
  }
}
