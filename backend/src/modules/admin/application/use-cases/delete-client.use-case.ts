import { Injectable } from '@nestjs/common';
import { ACCOUNT_CONSOLE_CLIENT_ID } from '../../../account/domain/account-console-client.js';
import { ProtectedClientError } from '../../../clients/domain/errors/protected-client.error.js';
import { ClientRepository } from '../../../clients/domain/repositories/client.repository.js';
import { ADMIN_CONSOLE_CLIENT_ID } from '../../../bootstrap/application/use-cases/ensure-admin-console-client.use-case.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface DeleteClientInput {
  realmName: string;
  clientId: string;
}

@Injectable()
export class DeleteClientUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly clients: ClientRepository,
  ) {}

  async execute({ realmName, clientId }: DeleteClientInput): Promise<void> {
    const realm = await this.finder.realm(realmName);
    const client = await this.finder.client(realm, clientId);
    if (
      client.clientId === ACCOUNT_CONSOLE_CLIENT_ID ||
      (realm.isMaster && client.clientId === ADMIN_CONSOLE_CLIENT_ID)
    ) {
      throw new ProtectedClientError(client.clientId);
    }
    await this.clients.delete(client.id);
  }
}
