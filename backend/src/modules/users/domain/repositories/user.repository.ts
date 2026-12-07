import type { LoginLockoutPolicy } from '../../../realms/domain/login-lockout-policy.js';
import type { User } from '../entities/user.entity.js';

export interface CreateUserData {
  realmId: string;
  username: string;
  email: string;
  emailVerified: boolean;
  passwordHash: string;
}

export interface UpdateUserData {
  enabled?: boolean;
  emailVerified?: boolean;
  passwordHash?: string;
}

export interface Page {
  offset: number;
  limit: number;
}

export abstract class UserRepository {
  abstract findById(realmId: string, id: string): Promise<User | null>;
  abstract findByEmail(realmId: string, email: string): Promise<User | null>;
  abstract findByUsername(
    realmId: string,
    username: string,
  ): Promise<User | null>;
  abstract list(realmId: string, page: Page): Promise<User[]>;
  abstract create(data: CreateUserData): Promise<User>;
  abstract update(id: string, data: UpdateUserData): Promise<User>;
  abstract recordLoginFailure(
    id: string,
    policy: LoginLockoutPolicy,
    now: Date,
  ): Promise<void>;
  abstract clearLoginFailures(id: string): Promise<void>;
  abstract enrollOtp(id: string, encryptedSecret: string): Promise<void>;
  abstract consumeOtpStep(id: string, step: number): Promise<boolean>;
  abstract removeOtp(id: string): Promise<void>;
}
