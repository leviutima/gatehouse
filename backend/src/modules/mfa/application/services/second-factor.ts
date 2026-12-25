import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { KeyEncryptor } from '../../../../shared/application/crypto/key-encryptor.js';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { TransactionManager } from '../../../../shared/application/persistence/transaction-manager.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { base32Encode } from '../../domain/base32.js';
import { otpauthUri } from '../../domain/otpauth-uri.js';
import {
  normalizeRecoveryCode,
  RECOVERY_CODE_BYTES,
  RECOVERY_CODE_COUNT,
  recoveryCodeFromBytes,
} from '../../domain/recovery-code.js';
import { RecoveryCodeRepository } from '../../domain/repositories/recovery-code.repository.js';
import { matchingTotpStep } from '../../domain/totp.js';

const OTP_SECRET_BYTES = 20;

export interface OtpSetup {
  secret: string;
  otpauthUri: string;
}

@Injectable()
export class SecondFactor {
  constructor(
    private readonly users: UserRepository,
    private readonly recoveryCodes: RecoveryCodeRepository,
    private readonly attempts: LoginAttempts,
    private readonly keyEncryptor: KeyEncryptor,
    private readonly secretHasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  isRequired(realm: Realm, user: User): boolean {
    return user.hasOtp || realm.otpRequired;
  }

  newEncryptedSecret(): string {
    return this.keyEncryptor.encrypt(
      randomBytes(OTP_SECRET_BYTES).toString('base64url'),
    );
  }

  setup(realm: Realm, user: User, encryptedSecret: string): OtpSetup {
    const secret = base32Encode(this.secretBytes(encryptedSecret));
    return {
      secret,
      otpauthUri: otpauthUri(realm.displayName, user.username, secret),
    };
  }

  async verify(realm: Realm, user: User, code: string): Promise<boolean> {
    if (this.attempts.isLocked(realm, user)) {
      return false;
    }
    if (
      (await this.matchesOtp(user, code)) ||
      (await this.usesRecoveryCode(user, code))
    ) {
      return true;
    }
    await this.attempts.failed(realm, user);
    return false;
  }

  async enroll(
    realm: Realm,
    user: User,
    encryptedSecret: string,
    code: string,
  ): Promise<string[] | null> {
    if (this.attempts.isLocked(realm, user)) {
      return null;
    }
    const step = matchingTotpStep(
      this.secretBytes(encryptedSecret),
      code.replace(/\s/g, ''),
      this.clock.now(),
    );
    if (step === null) {
      await this.attempts.failed(realm, user);
      return null;
    }

    return this.transactions.run(async () => {
      await this.users.enrollOtp(user.id, encryptedSecret);
      await this.users.consumeOtpStep(user.id, step);
      return this.replaceRecoveryCodes(realm, user);
    });
  }

  renewRecoveryCodes(realm: Realm, user: User): Promise<string[]> {
    return this.transactions.run(() => this.replaceRecoveryCodes(realm, user));
  }

  recoveryCodesLeft(user: User): Promise<number> {
    return this.recoveryCodes.countUnused(user.id);
  }

  async reset(user: User): Promise<void> {
    await this.transactions.run(async () => {
      await this.users.removeOtp(user.id);
      await this.recoveryCodes.deleteAll(user.id);
    });
  }

  private async replaceRecoveryCodes(
    realm: Realm,
    user: User,
  ): Promise<string[]> {
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      recoveryCodeFromBytes(randomBytes(RECOVERY_CODE_BYTES)),
    );
    await this.recoveryCodes.replaceAll(
      realm.id,
      user.id,
      codes.map((recoveryCode) => this.hashRecoveryCode(recoveryCode)),
    );
    return codes;
  }

  private async matchesOtp(user: User, code: string): Promise<boolean> {
    if (!user.otpSecret) {
      return false;
    }
    const step = matchingTotpStep(
      this.secretBytes(user.otpSecret),
      code.replace(/\s/g, ''),
      this.clock.now(),
    );
    return step !== null && this.users.consumeOtpStep(user.id, step);
  }

  private async usesRecoveryCode(user: User, code: string): Promise<boolean> {
    if (!user.hasOtp || normalizeRecoveryCode(code) === null) {
      return false;
    }
    return this.recoveryCodes.consume(
      user.id,
      this.hashRecoveryCode(code),
      this.clock.now(),
    );
  }

  private hashRecoveryCode(code: string): string {
    return this.secretHasher.hash(normalizeRecoveryCode(code) ?? code);
  }

  private secretBytes(encryptedSecret: string): Buffer {
    return Buffer.from(this.keyEncryptor.decrypt(encryptedSecret), 'base64url');
  }
}
