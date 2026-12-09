export abstract class RecoveryCodeRepository {
  abstract replaceAll(
    realmId: string,
    userId: string,
    codeHashes: readonly string[],
  ): Promise<void>;
  abstract consume(
    userId: string,
    codeHash: string,
    now: Date,
  ): Promise<boolean>;
  abstract countUnused(userId: string): Promise<number>;
  abstract deleteAll(userId: string): Promise<void>;
}
