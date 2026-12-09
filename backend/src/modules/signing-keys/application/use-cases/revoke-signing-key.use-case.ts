import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { ActiveSigningKeyRevocationError } from '../../domain/errors/active-signing-key-revocation.error.js';
import { SigningKeyNotFoundError } from '../../domain/errors/signing-key-not-found.error.js';
import { SigningKeyRepository } from '../../domain/repositories/signing-key.repository.js';

export interface RevokeSigningKeyInput {
  realmName: string;
  kid: string;
}

@Injectable()
export class RevokeSigningKeyUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly keys: SigningKeyRepository,
  ) {}

  async execute({ realmName, kid }: RevokeSigningKeyInput): Promise<void> {
    const realm = await this.realms.findByName(realmName);
    if (!realm) {
      throw new RealmNotFoundError(realmName);
    }
    if (await this.keys.deletePassive(realm.id, kid)) {
      return;
    }
    const key = await this.keys.findById(realm.id, kid);
    if (key?.isActive) {
      throw new ActiveSigningKeyRevocationError();
    }
    throw new SigningKeyNotFoundError(kid);
  }
}
