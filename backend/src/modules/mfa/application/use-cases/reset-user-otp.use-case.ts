import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { UserNotFoundError } from '../../../users/domain/errors/user-not-found.error.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { SecondFactor } from '../services/second-factor.js';

export interface ResetUserOtpInput {
  realmName: string;
  userId: string;
}

@Injectable()
export class ResetUserOtpUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
    private readonly secondFactor: SecondFactor,
  ) {}

  async execute({ realmName, userId }: ResetUserOtpInput): Promise<void> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    const user = await this.users.findById(realm.id, userId);
    if (!user) {
      throw new UserNotFoundError(userId);
    }
    await this.secondFactor.reset(user);
  }
}
