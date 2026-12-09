import { RecoveryCodeRepository } from '../domain/repositories/recovery-code.repository.js';

interface StoredRecoveryCode {
  realmId: string;
  userId: string;
  codeHash: string;
  usedAt: Date | null;
}

export class InMemoryRecoveryCodeRepository extends RecoveryCodeRepository {
  codes: StoredRecoveryCode[] = [];

  replaceAll(
    realmId: string,
    userId: string,
    codeHashes: readonly string[],
  ): Promise<void> {
    this.codes = [
      ...this.codes.filter((code) => code.userId !== userId),
      ...codeHashes.map((codeHash) => ({
        realmId,
        userId,
        codeHash,
        usedAt: null,
      })),
    ];
    return Promise.resolve();
  }

  consume(userId: string, codeHash: string, now: Date): Promise<boolean> {
    const code = this.codes.find(
      (candidate) =>
        candidate.userId === userId &&
        candidate.codeHash === codeHash &&
        candidate.usedAt === null,
    );
    if (code) {
      code.usedAt = now;
    }
    return Promise.resolve(code !== undefined);
  }

  countUnused(userId: string): Promise<number> {
    return Promise.resolve(
      this.codes.filter((code) => code.userId === userId && !code.usedAt)
        .length,
    );
  }

  deleteAll(userId: string): Promise<void> {
    this.codes = this.codes.filter((code) => code.userId !== userId);
    return Promise.resolve();
  }
}
