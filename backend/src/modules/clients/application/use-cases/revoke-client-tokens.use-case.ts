import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Client } from '../../domain/entities/client.entity.js';
import { ClientRepository } from '../../domain/repositories/client.repository.js';
import { RealmClientFinder } from '../services/realm-client-finder.js';

export interface RevokeClientTokensInput {
  realmName: string;
  clientId: string;
}

@Injectable()
export class RevokeClientTokensUseCase {
  constructor(
    private readonly finder: RealmClientFinder,
    private readonly clients: ClientRepository,
    private readonly clock: Clock,
  ) {}

  async execute({
    realmName,
    clientId,
  }: RevokeClientTokensInput): Promise<Client> {
    const { client } = await this.finder.client(realmName, clientId);
    return this.clients.update(client.id, { notBefore: this.clock.now() });
  }
}
