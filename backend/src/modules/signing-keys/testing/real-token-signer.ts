import type { KeyEncryptor } from '../../../shared/application/crypto/key-encryptor.js';
import { FakeTransactionManager } from '../../../shared/testing/fake-transaction-manager.js';
import { FixedClock } from '../../../shared/testing/test-clock.js';
import type { Clock } from '../../../shared/application/time/clock.js';
import { RealmTokenSigner } from '../application/services/realm-token-signer.js';
import { SigningKeyProvisioner } from '../application/services/signing-key-provisioner.js';
import { SigningKeyRotator } from '../application/services/signing-key-rotator.js';
import type { SigningKeyRepository } from '../domain/repositories/signing-key.repository.js';
import { JoseEs256KeyPairGenerator } from '../infrastructure/crypto/jose-es256-key-pair-generator.js';
import { JoseJwtSigner } from '../infrastructure/crypto/jose-jwt-signer.js';

export function realTokenSigner(
  keys: SigningKeyRepository,
  encryptor: KeyEncryptor,
  clock: Clock = new FixedClock(),
): RealmTokenSigner {
  const generator = new JoseEs256KeyPairGenerator();
  return new RealmTokenSigner(
    new SigningKeyRotator(
      keys,
      new SigningKeyProvisioner(keys, generator, encryptor),
      generator,
      encryptor,
      new FakeTransactionManager(),
      clock,
    ),
    encryptor,
    new JoseJwtSigner(),
  );
}
