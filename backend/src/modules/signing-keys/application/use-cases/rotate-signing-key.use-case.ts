import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import type { SigningKey } from '../../domain/entities/signing-key.entity.js';
import { SigningKeyRotator } from '../services/signing-key-rotator.js';

@Injectable()
export class RotateSigningKeyUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly rotator: SigningKeyRotator,
  ) {}

  async execute(realmName: string): Promise<SigningKey> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    return this.rotator.rotate(realm);
  }
}
