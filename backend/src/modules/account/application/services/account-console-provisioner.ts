import { Injectable } from '@nestjs/common';
import { ClientType } from '../../../clients/domain/client-type.js';
import { Client } from '../../../clients/domain/entities/client.entity.js';
import { ClientAlreadyExistsError } from '../../../clients/domain/errors/client-already-exists.error.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import {
  ClientRepository,
  CreateClientData,
} from '../../../clients/domain/repositories/client.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { ACCOUNT_CONSOLE_CLIENT_ID } from '../../domain/account-console-client.js';
import { AccountConsoleUrls } from '../account-console-urls.js';

@Injectable()
export class AccountConsoleProvisioner {
  constructor(
    private readonly clients: ClientRepository,
    private readonly urls: AccountConsoleUrls,
  ) {}

  async ensureClient(realm: Realm): Promise<boolean> {
    const url = this.urls.forRealm(realm.name);
    if (
      url === null ||
      (await this.clients.findByClientId(realm.id, ACCOUNT_CONSOLE_CLIENT_ID))
    ) {
      return false;
    }

    const data: CreateClientData = {
      realmId: realm.id,
      clientId: ACCOUNT_CONSOLE_CLIENT_ID,
      name: 'Account console',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: [`${url}/callback`],
      postLogoutRedirectUris: [url],
      webOrigins: [new URL(url).origin],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
      requireDpop: true,
    };
    Client.assertValid(data);

    try {
      await this.clients.create(data);
      return true;
    } catch (error) {
      if (error instanceof ClientAlreadyExistsError) {
        return false;
      }
      throw error;
    }
  }
}
