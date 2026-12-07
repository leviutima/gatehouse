import { Injectable } from '@nestjs/common';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { AdminAuthorizer } from '../../../roles/application/services/admin-authorizer.js';
import { LastRealmAdminError } from '../../../roles/domain/errors/last-realm-admin.error.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { SelfRemovalError } from '../../domain/errors/self-removal.error.js';

@Injectable()
export class UserRemovalGuard {
  constructor(private readonly authorizer: AdminAuthorizer) {}

  async assertRemovable(
    realm: Realm,
    user: User,
    actor: Principal,
  ): Promise<void> {
    if (actor.realm === realm.name && actor.subject === user.id) {
      throw new SelfRemovalError();
    }
    if (
      user.enabled &&
      (await this.authorizer.isLastEnabledAdmin(realm.name, user.id))
    ) {
      throw new LastRealmAdminError(realm.name);
    }
  }
}
