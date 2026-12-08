import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import type { User } from '../../domain/entities/user.entity.js';
import {
  Page,
  UserQuery,
  UserRepository,
} from '../../domain/repositories/user.repository.js';

export interface ListUsersInput extends Page, UserQuery {
  realmName: string;
}

export interface UserList {
  users: User[];
  total: number;
}

@Injectable()
export class ListUsersUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly users: UserRepository,
  ) {}

  async execute({
    realmName,
    offset,
    limit,
    search,
  }: ListUsersInput): Promise<UserList> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    const query = { search };
    const [users, total] = await Promise.all([
      this.users.list(realm.id, { offset, limit }, query),
      this.users.count(realm.id, query),
    ]);
    return { users, total };
  }
}
