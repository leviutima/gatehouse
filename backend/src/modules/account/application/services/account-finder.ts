import { Injectable } from '@nestjs/common';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserNotFoundError } from '../../../users/domain/errors/user-not-found.error.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AccountHolder } from '../account-holder.js';

export interface Account {
  realm: Realm;
  user: User;
}

@Injectable()
export class AccountFinder {
  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
  ) {}

  async find({ realmName, userId }: AccountHolder): Promise<Account> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    const user = await this.users.findById(realm.id, userId);
    if (!user) {
      throw new UserNotFoundError(userId);
    }
    return { realm, user };
  }
}
