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
  name?: string | null;
  enabled?: boolean;
  emailVerified?: boolean;
  passwordHash?: string;
}

export interface ChangeEmailData {
  email: string;
  username?: string;
}

export interface AnonymizeUserData {
  username: string;
  email: string;
  passwordHash: string;
  anonymizedAt: Date;
}

export interface Page {
  offset: number;
  limit: number;
}

export interface UserQuery {
  search?: string;
}

export abstract class UserRepository {
  abstract findById(realmId: string, id: string): Promise<User | null>;
  abstract findByEmail(realmId: string, email: string): Promise<User | null>;
  abstract findByUsername(
    realmId: string,
    username: string,
  ): Promise<User | null>;
  abstract list(
    realmId: string,
    page: Page,
    query?: UserQuery,
  ): Promise<User[]>;
  abstract count(realmId: string, query?: UserQuery): Promise<number>;
  abstract create(data: CreateUserData): Promise<User>;
  abstract update(id: string, data: UpdateUserData): Promise<User>;
  abstract changeEmail(id: string, data: ChangeEmailData): Promise<User>;
  abstract recordLoginFailure(
    id: string,
    policy: LoginLockoutPolicy,
    now: Date,
  ): Promise<void>;
  abstract clearLoginFailures(id: string): Promise<void>;
  abstract enrollOtp(id: string, encryptedSecret: string): Promise<void>;
  abstract consumeOtpStep(id: string, step: number): Promise<boolean>;
  abstract removeOtp(id: string): Promise<void>;
  abstract anonymize(id: string, data: AnonymizeUserData): Promise<User>;
  abstract delete(id: string): Promise<void>;
}
