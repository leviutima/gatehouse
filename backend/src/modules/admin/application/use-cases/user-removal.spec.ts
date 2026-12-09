import type { Principal } from '../../../../shared/application/auth/principal.js';
import { FakePasswordHasher } from '../../../../shared/testing/fake-password-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { AdminAuthorizer } from '../../../roles/application/services/admin-authorizer.js';
import { LastRealmAdminError } from '../../../roles/domain/errors/last-realm-admin.error.js';
import { InMemoryRoleRepository } from '../../../roles/testing/in-memory-role.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserAnonymizedError } from '../../../users/domain/errors/user-anonymized.error.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { SelfRemovalError } from '../../domain/errors/self-removal.error.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';
import { UserRemovalGuard } from '../services/user-removal-guard.js';
import { AnonymizeUserUseCase } from './anonymize-user.use-case.js';
import { DeleteUserUseCase } from './delete-user.use-case.js';
import { UpdateUserUseCase } from './update-user.use-case.js';

describe('removing a user', () => {
  const shop = aRealm({ id: 'shop-id', name: 'shop' });
  let users: InMemoryUserRepository;
  let roles: InMemoryRoleRepository;
  let anonymize: AnonymizeUserUseCase;
  let remove: DeleteUserUseCase;
  let update: UpdateUserUseCase;
  let ana: User;
  let bia: User;
  let anaActor: Principal;

  beforeEach(async () => {
    const realms = new InMemoryRealmRepository([shop]);
    users = new InMemoryUserRepository();
    roles = new InMemoryRoleRepository(realms, users);
    const finder = new RealmResourceFinder(
      realms,
      users,
      roles,
      new InMemoryClientRepository(),
    );
    const authorizer = new AdminAuthorizer(roles);
    const guard = new UserRemovalGuard(authorizer);
    anonymize = new AnonymizeUserUseCase(
      finder,
      users,
      guard,
      new FakePasswordHasher(),
      new SequentialSecretGenerator('random'),
      new FixedClock(),
    );
    remove = new DeleteUserUseCase(finder, users, guard);
    update = new UpdateUserUseCase(finder, users, authorizer);
    const newUser = (username: string) =>
      users.create({
        realmId: shop.id,
        username,
        email: `${username}@shop.example`,
        emailVerified: true,
        passwordHash: 'hashed:secret',
      });
    ana = await newUser('ana');
    bia = await newUser('bia');
    const admin = await roles.create({
      realmId: shop.id,
      name: 'admin',
      description: null,
    });
    await roles.assign({ realmId: shop.id, userId: ana.id, roleId: admin.id });
    anaActor = {
      subject: ana.id,
      realm: 'shop',
      clientId: 'admin-console',
      scopes: [],
    };
  });

  it('wipes what identifies the user but keeps the id', async () => {
    await users.enrollOtp(bia.id, 'encrypted');

    const anonymized = await anonymize.execute({
      realmName: 'shop',
      userId: bia.id,
      actor: anaActor,
    });

    expect(anonymized).toMatchObject({
      id: bia.id,
      username: `anonymized-${bia.id}`,
      email: `${bia.id}@anonymized.invalid`,
      emailVerified: false,
      passwordHash: 'hashed:random-1',
      enabled: false,
      otpSecret: null,
      anonymizedAt: TEST_NOW,
    });
  });

  it('refuses to anonymize a user twice or change them afterwards', async () => {
    const input = { realmName: 'shop', userId: bia.id, actor: anaActor };
    await anonymize.execute(input);

    await expect(anonymize.execute(input)).rejects.toBeInstanceOf(
      UserAnonymizedError,
    );
    await expect(
      update.execute({
        realmName: 'shop',
        userId: bia.id,
        changes: { enabled: true },
      }),
    ).rejects.toBeInstanceOf(UserAnonymizedError);
  });

  it('deletes the user for good', async () => {
    await remove.execute({
      realmName: 'shop',
      userId: bia.id,
      actor: anaActor,
    });

    expect(users.users.map((user) => user.id)).toEqual([ana.id]);
  });

  it('never lets an admin remove their own account', async () => {
    const input = { realmName: 'shop', userId: ana.id, actor: anaActor };

    await expect(remove.execute(input)).rejects.toBeInstanceOf(
      SelfRemovalError,
    );
    await expect(anonymize.execute(input)).rejects.toBeInstanceOf(
      SelfRemovalError,
    );
  });

  it('keeps the last enabled admin of the realm', async () => {
    const master: Principal = {
      subject: 'master-admin',
      realm: 'master',
      clientId: 'admin-console',
      scopes: [],
    };

    await expect(
      remove.execute({ realmName: 'shop', userId: ana.id, actor: master }),
    ).rejects.toBeInstanceOf(LastRealmAdminError);
    expect(users.users).toHaveLength(2);
  });
});
