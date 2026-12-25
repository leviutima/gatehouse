import { ClientType } from '../../../clients/domain/client-type.js';
import { ClientNotFoundError } from '../../../clients/domain/errors/client-not-found.error.js';
import { ProtectedClientError } from '../../../clients/domain/errors/protected-client.error.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { MasterRealmCannotBeDeletedError } from '../../../realms/domain/errors/master-realm-cannot-be-deleted.error.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryRoleRepository } from '../../../roles/testing/in-memory-role.repository.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';
import { DeleteClientUseCase } from './delete-client.use-case.js';
import { DeleteRealmUseCase } from './delete-realm.use-case.js';

describe('removing clients and realms', () => {
  const master = aRealm({ id: 'master-id', name: 'master' });
  const shop = aRealm({ id: 'shop-id', name: 'shop' });
  let realms: InMemoryRealmRepository;
  let clients: InMemoryClientRepository;
  let deleteClient: DeleteClientUseCase;
  let deleteRealm: DeleteRealmUseCase;

  const addClient = (realmId: string, clientId: string) =>
    clients.create({
      realmId,
      clientId,
      name: clientId,
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: ['https://app.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });

  beforeEach(() => {
    realms = new InMemoryRealmRepository([master, shop]);
    clients = new InMemoryClientRepository();
    const users = new InMemoryUserRepository();
    const finder = new RealmResourceFinder(
      realms,
      users,
      new InMemoryRoleRepository(realms, users),
      clients,
    );
    deleteClient = new DeleteClientUseCase(finder, clients);
    deleteRealm = new DeleteRealmUseCase(finder, realms);
  });

  it('deletes a client of the realm', async () => {
    await addClient(shop.id, 'web');
    const other = await addClient(shop.id, 'mobile');

    await deleteClient.execute({ realmName: 'shop', clientId: 'web' });

    expect(clients.clients).toEqual([other]);
  });

  it('keeps the admin console client of the master realm', async () => {
    await addClient(master.id, 'admin-console');

    await expect(
      deleteClient.execute({ realmName: 'master', clientId: 'admin-console' }),
    ).rejects.toBeInstanceOf(ProtectedClientError);
  });

  it('keeps the account console client of every realm', async () => {
    await addClient(shop.id, 'account-console');

    await expect(
      deleteClient.execute({ realmName: 'shop', clientId: 'account-console' }),
    ).rejects.toBeInstanceOf(ProtectedClientError);
  });

  it('lets other realms delete a client named like the console', async () => {
    await addClient(shop.id, 'admin-console');

    await deleteClient.execute({
      realmName: 'shop',
      clientId: 'admin-console',
    });

    expect(clients.clients).toEqual([]);
  });

  it('reports an unknown client', async () => {
    await expect(
      deleteClient.execute({ realmName: 'shop', clientId: 'missing' }),
    ).rejects.toBeInstanceOf(ClientNotFoundError);
  });

  it('deletes a realm but never the master realm', async () => {
    await deleteRealm.execute('shop');

    expect(realms.realms).toEqual([master]);
    await expect(deleteRealm.execute('master')).rejects.toBeInstanceOf(
      MasterRealmCannotBeDeletedError,
    );
  });
});
