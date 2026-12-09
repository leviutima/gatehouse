import { Injectable } from '@nestjs/common';
import { KeyEncryptor } from '../../../../shared/application/crypto/key-encryptor.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { SigningKey } from '../../domain/entities/signing-key.entity.js';
import { ActiveSigningKeyAlreadyExistsError } from '../../domain/errors/active-signing-key-already-exists.error.js';
import { SigningKeyRepository } from '../../domain/repositories/signing-key.repository.js';
import { SigningKeyStatus } from '../../domain/signing-key-status.js';
import { KeyPairGenerator } from '../key-pair-generator.js';
import { SigningKeyProvisioner } from './signing-key-provisioner.js';

export const JWKS_MAX_AGE_SECONDS = 300;

@Injectable()
export class SigningKeyRotator {
  constructor(
    private readonly keys: SigningKeyRepository,
    private readonly provisioner: SigningKeyProvisioner,
    private readonly generator: KeyPairGenerator,
    private readonly encryptor: KeyEncryptor,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async current(realm: Realm): Promise<SigningKey> {
    const active = await this.provisioner.ensureActive(realm.id);
    return active.isDueForRotation(realm.keyRotationDays, this.clock.now())
      ? this.replace(realm, active)
      : active;
  }

  async rotate(realm: Realm): Promise<SigningKey> {
    return this.replace(realm, await this.provisioner.ensureActive(realm.id));
  }

  private async replace(realm: Realm, active: SigningKey): Promise<SigningKey> {
    const now = this.clock.now();
    const retireAt = new Date(
      now.getTime() + (realm.accessTokenLifespan + JWKS_MAX_AGE_SECONDS) * 1000,
    );
    const { publicJwk, privateKeyPkcs8 } = await this.generator.generate();

    try {
      const key = await this.transactions.run(async () => {
        if (!(await this.keys.demoteActive(realm.id, active.id, retireAt))) {
          throw new ActiveSigningKeyAlreadyExistsError();
        }
        return this.keys.create({
          realmId: realm.id,
          algorithm: this.generator.algorithm,
          status: SigningKeyStatus.ACTIVE,
          publicJwk,
          encryptedPrivateKey: this.encryptor.encrypt(privateKeyPkcs8),
        });
      });
      await this.keys.deleteRetired(realm.id, now);
      return key;
    } catch (error) {
      if (error instanceof ActiveSigningKeyAlreadyExistsError) {
        const winner = await this.keys.findActive(realm.id);
        if (winner) {
          return winner;
        }
      }
      throw error;
    }
  }
}
