import { Injectable } from '@nestjs/common';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';
import { UserRemovalGuard } from '../services/user-removal-guard.js';

export interface DeleteUserInput {
  realmName: string;
  userId: string;
  actor: Principal;
}

@Injectable()
export class DeleteUserUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly users: UserRepository,
    private readonly guard: UserRemovalGuard,
  ) {}

  async execute({ realmName, userId, actor }: DeleteUserInput): Promise<void> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.user(realm, userId);
    await this.guard.assertRemovable(realm, user, actor);
    await this.users.delete(user.id);
  }
}
