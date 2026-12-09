import { TEST_NOW } from '../../../shared/testing/test-clock.js';
import {
  SigningKey,
  type SigningKeyProps,
} from '../domain/entities/signing-key.entity.js';
import { ActiveSigningKeyAlreadyExistsError } from '../domain/errors/active-signing-key-already-exists.error.js';
import {
  CreateSigningKeyData,
  SigningKeyRepository,
} from '../domain/repositories/signing-key.repository.js';
import { SigningKeyStatus } from '../domain/signing-key-status.js';

export class InMemorySigningKeyRepository extends SigningKeyRepository {
  keys: SigningKey[];
  private created = 0;

  constructor(
    keys: SigningKey[] = [],
    private readonly createdAt = () => TEST_NOW,
  ) {
    super();
    this.keys = [...keys];
  }

  findActive(realmId: string): Promise<SigningKey | null> {
    return Promise.resolve(
      this.keys.find((key) => key.realmId === realmId && key.isActive) ?? null,
    );
  }

  findPublished(realmId: string, now: Date): Promise<SigningKey[]> {
    return Promise.resolve(
      this.keys.filter(
        (key) => key.realmId === realmId && key.isPublishedAt(now),
      ),
    );
  }

  findById(realmId: string, id: string): Promise<SigningKey | null> {
    return Promise.resolve(
      this.keys.find((key) => key.realmId === realmId && key.id === id) ?? null,
    );
  }

  create(data: CreateSigningKeyData): Promise<SigningKey> {
    const activeExists = this.keys.some(
      (key) => key.realmId === data.realmId && key.isActive,
    );
    if (data.status === SigningKeyStatus.ACTIVE && activeExists) {
      return Promise.reject(new ActiveSigningKeyAlreadyExistsError());
    }
    this.created += 1;
    const key = new SigningKey({
      id: `key-${this.created}`,
      retireAt: null,
      createdAt: this.createdAt(),
      updatedAt: this.createdAt(),
      ...data,
    });
    this.keys.push(key);
    return Promise.resolve(key);
  }

  demoteActive(realmId: string, id: string, retireAt: Date): Promise<boolean> {
    const key = this.keys.find(
      (candidate) =>
        candidate.realmId === realmId &&
        candidate.id === id &&
        candidate.isActive,
    );
    if (!key) {
      return Promise.resolve(false);
    }
    this.replace(key, { status: SigningKeyStatus.PASSIVE, retireAt });
    return Promise.resolve(true);
  }

  deletePassive(realmId: string, id: string): Promise<boolean> {
    const before = this.keys.length;
    this.keys = this.keys.filter(
      (key) => !(key.realmId === realmId && key.id === id && !key.isActive),
    );
    return Promise.resolve(this.keys.length < before);
  }

  deleteRetired(realmId: string, now: Date): Promise<void> {
    this.keys = this.keys.filter(
      (key) => key.realmId !== realmId || key.isPublishedAt(now),
    );
    return Promise.resolve();
  }

  private replace(key: SigningKey, changes: Partial<SigningKeyProps>): void {
    this.keys = this.keys.map((candidate) =>
      candidate === key
        ? new SigningKey({
            id: key.id,
            realmId: key.realmId,
            algorithm: key.algorithm,
            status: key.status,
            publicJwk: key.publicJwk,
            encryptedPrivateKey: key.encryptedPrivateKey,
            retireAt: key.retireAt,
            createdAt: key.createdAt,
            updatedAt: key.updatedAt,
            ...changes,
          })
        : candidate,
    );
  }
}
