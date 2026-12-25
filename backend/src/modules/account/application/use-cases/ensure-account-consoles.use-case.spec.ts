import { ClientType } from '../../../clients/domain/client-type.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { FakeAccountConsoleUrls } from '../../testing/fake-account-console-urls.js';
import { AccountConsoleProvisioner } from '../services/account-console-provisioner.js';
import { EnsureAccountConsolesUseCase } from './ensure-account-consoles.use-case.js';

describe('EnsureAccountConsolesUseCase', () => {
  let clients: InMemoryClientRepository;
  let urls: FakeAccountConsoleUrls;
  let useCase: EnsureAccountConsolesUseCase;

  beforeEach(() => {
    clients = new InMemoryClientRepository();
    urls = new FakeAccountConsoleUrls();
    useCase = new EnsureAccountConsolesUseCase(
      new InMemoryRealmRepository([
        aRealm({ name: 'master' }),
        aRealm({ name: 'shop' }),
      ]),
      new AccountConsoleProvisioner(clients, urls),
    );
  });

  it('gives every realm a public client that returns to its account page', async () => {
    await expect(useCase.execute()).resolves.toEqual(['master', 'shop']);

    expect(clients.clients).toHaveLength(2);
    expect(clients.clients[1]).toEqual(
      expect.objectContaining({
        realmId: 'shop-id',
        clientId: 'account-console',
        type: ClientType.PUBLIC,
        secretHash: null,
        redirectUris: ['https://console.example/account/shop/callback'],
        postLogoutRedirectUris: ['https://console.example/account/shop'],
        webOrigins: ['https://console.example'],
        grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
        requireDpop: true,
      }),
    );
  });

  it('leaves existing clients untouched', async () => {
    await useCase.execute();
    urls.consoleUrl = 'https://other.example';

    await expect(useCase.execute()).resolves.toEqual([]);
    expect(clients.clients).toHaveLength(2);
    expect(clients.clients[0].webOrigins).toEqual(['https://console.example']);
  });

  it('creates nothing without a console', async () => {
    urls.consoleUrl = null;

    await expect(useCase.execute()).resolves.toEqual([]);
    expect(clients.clients).toEqual([]);
  });
});
