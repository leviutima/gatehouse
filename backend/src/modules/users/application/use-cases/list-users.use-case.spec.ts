import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryUserRepository } from '../../testing/in-memory-user.repository.js';
import { ListUsersUseCase } from './list-users.use-case.js';

describe('ListUsersUseCase', () => {
  const shop = aRealm({ id: 'shop-id', name: 'shop' });
  const other = aRealm({ id: 'other-id', name: 'other' });
  let users: InMemoryUserRepository;
  let listUsers: ListUsersUseCase;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    listUsers = new ListUsersUseCase(
      new InMemoryRealmRepository([shop, other]),
      users,
    );
    for (const [realmId, username] of [
      ['shop-id', 'ana'],
      ['shop-id', 'bob'],
      ['shop-id', 'carla'],
      ['other-id', 'ana'],
    ]) {
      await users.create({
        realmId,
        username,
        email: `${username}@mail.example`,
        emailVerified: false,
        passwordHash: 'hash',
      });
    }
  });

  const usernames = (list: { users: { username: string }[] }) =>
    list.users.map((user) => user.username);

  it('returns one page and the total of the realm', async () => {
    const list = await listUsers.execute({
      realmName: 'shop',
      offset: 1,
      limit: 1,
    });

    expect(usernames(list)).toEqual(['bob']);
    expect(list.total).toBe(3);
  });

  it('searches the username and email of every page, ignoring case', async () => {
    const list = await listUsers.execute({
      realmName: 'shop',
      offset: 0,
      limit: 50,
      search: 'CAR',
    });

    expect(usernames(list)).toEqual(['carla']);
    expect(list.total).toBe(1);
  });

  it('reports an unknown realm', async () => {
    await expect(
      listUsers.execute({ realmName: 'nope', offset: 0, limit: 50 }),
    ).rejects.toBeInstanceOf(RealmNotFoundError);
  });
});
