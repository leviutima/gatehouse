import { FakeKeyEncryptor } from '../../../../shared/testing/fake-key-encryptor.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { ActiveSigningKeyRevocationError } from '../../domain/errors/active-signing-key-revocation.error.js';
import { SigningKeyNotFoundError } from '../../domain/errors/signing-key-not-found.error.js';
import { FakeKeyPairGenerator } from '../../testing/fake-key-pair-generator.js';
import { InMemorySigningKeyRepository } from '../../testing/in-memory-signing-key.repository.js';
import { SigningKeyProvisioner } from '../services/signing-key-provisioner.js';
import { SigningKeyRotator } from '../services/signing-key-rotator.js';
import { RevokeSigningKeyUseCase } from './revoke-signing-key.use-case.js';
import { RotateSigningKeyUseCase } from './rotate-signing-key.use-case.js';

describe('RevokeSigningKeyUseCase', () => {
  const shop = aRealm({ id: 'shop-id', name: 'shop' });
  let keys: InMemorySigningKeyRepository;
  let rotate: RotateSigningKeyUseCase;
  let revoke: RevokeSigningKeyUseCase;

  beforeEach(() => {
    const clock = new ManualClock();
    const realms = new InMemoryRealmRepository([shop]);
    const generator = new FakeKeyPairGenerator();
    const encryptor = new FakeKeyEncryptor();
    keys = new InMemorySigningKeyRepository([], () => clock.now());
    rotate = new RotateSigningKeyUseCase(
      realms,
      new SigningKeyRotator(
        keys,
        new SigningKeyProvisioner(keys, generator, encryptor),
        generator,
        encryptor,
        new FakeTransactionManager(),
        clock,
      ),
    );
    revoke = new RevokeSigningKeyUseCase(realms, keys);
  });

  it('removes a passive key at once', async () => {
    await rotate.execute('shop');
    const passive = keys.keys.find((key) => !key.isActive)!;

    await revoke.execute({ realmName: 'shop', kid: passive.kid });

    expect(keys.keys.map((key) => key.kid)).not.toContain(passive.kid);
    expect(keys.keys).toHaveLength(1);
  });

  it('refuses to revoke the active key', async () => {
    const active = await rotate.execute('shop');

    await expect(
      revoke.execute({ realmName: 'shop', kid: active.kid }),
    ).rejects.toBeInstanceOf(ActiveSigningKeyRevocationError);
  });

  it('reports unknown keys and realms', async () => {
    await expect(
      revoke.execute({ realmName: 'shop', kid: 'missing' }),
    ).rejects.toBeInstanceOf(SigningKeyNotFoundError);
    await expect(
      revoke.execute({ realmName: 'nope', kid: 'missing' }),
    ).rejects.toBeInstanceOf(RealmNotFoundError);
  });
});
