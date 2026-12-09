import { FakeKeyEncryptor } from '../../../../shared/testing/fake-key-encryptor.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { SigningKeyStatus } from '../../domain/signing-key-status.js';
import { FakeKeyPairGenerator } from '../../testing/fake-key-pair-generator.js';
import { InMemorySigningKeyRepository } from '../../testing/in-memory-signing-key.repository.js';
import { SigningKeyProvisioner } from './signing-key-provisioner.js';
import { SigningKeyRotator } from './signing-key-rotator.js';

const DAY = 24 * 60 * 60;

describe('SigningKeyRotator', () => {
  const shop = aRealm({
    id: 'shop-id',
    accessTokenLifespan: 600,
    keyRotationDays: 30,
  });
  let clock: ManualClock;
  let keys: InMemorySigningKeyRepository;
  let rotator: SigningKeyRotator;

  beforeEach(() => {
    clock = new ManualClock();
    keys = new InMemorySigningKeyRepository([], () => clock.now());
    const generator = new FakeKeyPairGenerator();
    const encryptor = new FakeKeyEncryptor();
    rotator = new SigningKeyRotator(
      keys,
      new SigningKeyProvisioner(keys, generator, encryptor),
      generator,
      encryptor,
      new FakeTransactionManager(),
      clock,
    );
  });

  it('creates the first key when the realm has none', async () => {
    const key = await rotator.current(shop);

    expect(key.isActive).toBe(true);
    expect(keys.keys).toHaveLength(1);
  });

  it('keeps the active key until the rotation interval passes', async () => {
    const first = await rotator.current(shop);
    clock.advance(30 * DAY - 1);

    await expect(rotator.current(shop)).resolves.toEqual(first);
  });

  it('rotates by itself once the interval passes', async () => {
    const first = await rotator.current(shop);
    clock.advance(30 * DAY);

    const second = await rotator.current(shop);

    expect(second.id).not.toBe(first.id);
    expect(second.isActive).toBe(true);
  });

  it('never rotates by itself when the realm turned it off', async () => {
    const manual = aRealm({ id: 'shop-id', keyRotationDays: null });
    const first = await rotator.current(manual);
    clock.advance(1000 * DAY);

    await expect(rotator.current(manual)).resolves.toEqual(first);
  });

  it('keeps the old key for verification until its last token and the JWKS cache expire', async () => {
    const first = await rotator.current(shop);

    const second = await rotator.rotate(shop);

    const old = keys.keys.find((key) => key.id === first.id);
    expect(old).toMatchObject({
      status: SigningKeyStatus.PASSIVE,
      retireAt: new Date(clock.now().getTime() + (600 + 300) * 1000),
    });
    expect(
      (await keys.findPublished('shop-id', clock.now())).map((key) => key.id),
    ).toEqual([first.id, second.id]);
  });

  it('drops retired keys on the next rotation', async () => {
    const first = await rotator.current(shop);
    await rotator.rotate(shop);
    clock.advance(900);

    await rotator.rotate(shop);

    expect(keys.keys.map((key) => key.id)).not.toContain(first.id);
    expect(keys.keys).toHaveLength(2);
  });

  it('returns the key of a concurrent rotation that won the race', async () => {
    const first = await rotator.current(shop);
    const demote = keys.demoteActive.bind(keys);
    vi.spyOn(keys, 'demoteActive').mockImplementationOnce(async (...args) => {
      await demote(...args);
      await keys.create({
        realmId: 'shop-id',
        algorithm: 'ES256',
        status: SigningKeyStatus.ACTIVE,
        publicJwk: first.publicJwk,
        encryptedPrivateKey: 'winner',
      });
      return false;
    });

    const key = await rotator.rotate(shop);

    expect(key.encryptedPrivateKey).toBe('winner');
    expect(keys.keys.filter((candidate) => candidate.isActive)).toHaveLength(1);
  });
});
