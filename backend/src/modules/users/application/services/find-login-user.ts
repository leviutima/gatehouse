import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import type { User } from '../../domain/entities/user.entity.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';

export function findLoginUser(
  users: UserRepository,
  realm: Realm,
  identifier: string,
): Promise<User | null> {
  const byEmail =
    realm.loginIdentifier === LoginIdentifier.EMAIL ||
    (realm.loginIdentifier === LoginIdentifier.USERNAME_OR_EMAIL &&
      identifier.includes('@'));
  return byEmail
    ? users.findByEmail(realm.id, identifier)
    : users.findByUsername(realm.id, identifier);
}
