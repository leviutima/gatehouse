import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { ClientType } from '../../src/modules/clients/domain/client-type.js';
import type { Client } from '../../src/modules/clients/domain/entities/client.entity.js';
import { GrantType } from '../../src/modules/clients/domain/grant-type.js';
import { ClientRepository } from '../../src/modules/clients/domain/repositories/client.repository.js';
import type { Realm } from '../../src/modules/realms/domain/entities/realm.entity.js';
import { AccessTokenIssuer } from '../../src/modules/oidc/application/services/access-token-issuer.js';
import { RealmRepository } from '../../src/modules/realms/domain/repositories/realm.repository.js';
import { UNKNOWN_DEVICE } from '../../src/modules/sessions/domain/session-device.js';
import { SessionManager } from '../../src/modules/sessions/application/services/session-manager.js';
import { UserRepository } from '../../src/modules/users/domain/repositories/user.repository.js';

const CONSOLE_CLIENT_ID = 'admin-console';

export async function userAccessToken(
  app: INestApplication<App>,
  realmName: string,
  userId: string,
): Promise<string> {
  const realm = await app.get(RealmRepository).findByName(realmName);
  const user = realm
    ? await app.get(UserRepository).findById(realm.id, userId)
    : null;
  if (!realm || !user) {
    throw new Error(`No user ${userId} in realm ${realmName}`);
  }

  const client = await consoleClientOf(app, realm);
  const { session } = await app
    .get(SessionManager)
    .start(realm, user, ['pwd'], UNKNOWN_DEVICE);
  const { token } = await app.get(AccessTokenIssuer).issue({
    realm,
    subject: user.id,
    clientId: client.clientId,
    sessionId: session.id,
  });
  return token;
}

async function consoleClientOf(
  app: INestApplication<App>,
  realm: Realm,
): Promise<Client> {
  const clients = app.get(ClientRepository);
  return (
    (await clients.findByClientId(realm.id, CONSOLE_CLIENT_ID)) ??
    clients.create({
      realmId: realm.id,
      clientId: CONSOLE_CLIENT_ID,
      name: 'Admin console',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: ['http://localhost:8080/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    })
  );
}
