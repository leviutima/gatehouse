import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import type { SigningKey } from '../../domain/entities/signing-key.entity.js';
import { SigningKeyRepository } from '../../domain/repositories/signing-key.repository.js';
import { SigningKeyProvisioner } from '../services/signing-key-provisioner.js';

@Injectable()
export class ListSigningKeysUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly keys: SigningKeyRepository,
    private readonly provisioner: SigningKeyProvisioner,
    private readonly clock: Clock,
  ) {}

  async execute(realmName: string): Promise<SigningKey[]> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    await this.provisioner.ensureActive(realm.id);
    return this.keys.findPublished(realm.id, this.clock.now());
  }
}
