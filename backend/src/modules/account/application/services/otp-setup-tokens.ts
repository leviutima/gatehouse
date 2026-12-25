import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { KeyEncryptor } from '../../../../shared/application/crypto/key-encryptor.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { User } from '../../../users/domain/entities/user.entity.js';

export const OTP_SETUP_LIFETIME_SECONDS = 10 * 60;
const PURPOSE = 'otp-setup';

const payloadSchema = z.object({
  purpose: z.literal(PURPOSE),
  userId: z.string(),
  encryptedSecret: z.string(),
  expiresAt: z.number(),
});

@Injectable()
export class OtpSetupTokens {
  constructor(
    private readonly encryptor: KeyEncryptor,
    private readonly clock: Clock,
  ) {}

  issue(user: User, encryptedSecret: string): string {
    const payload: z.input<typeof payloadSchema> = {
      purpose: PURPOSE,
      userId: user.id,
      encryptedSecret,
      expiresAt: this.clock.now().getTime() + OTP_SETUP_LIFETIME_SECONDS * 1000,
    };
    return this.encryptor.encrypt(JSON.stringify(payload));
  }

  secretFrom(token: string, user: User): string | null {
    const payload = this.read(token);
    return payload?.userId === user.id &&
      this.clock.now().getTime() < payload.expiresAt
      ? payload.encryptedSecret
      : null;
  }

  private read(token: string): z.output<typeof payloadSchema> | null {
    try {
      return payloadSchema.parse(JSON.parse(this.encryptor.decrypt(token)));
    } catch {
      return null;
    }
  }
}
