import type { Realm } from '../entities/realm.entity.js';
import type { LoginIdentifier } from '../login-identifier.js';

export interface CreateRealmData {
  name: string;
  displayName: string;
  loginIdentifier: LoginIdentifier;
  passwordMinLength?: number;
  accessTokenLifespan?: number;
  sessionIdleTimeout?: number;
  sessionMaxLifespan?: number;
  bruteForceProtected?: boolean;
  maxLoginFailures?: number;
  lockoutDuration?: number;
  otpRequired?: boolean;
  emailVerificationRequired?: boolean;
  keyRotationDays?: number | null;
}

export interface UpdateRealmData {
  displayName?: string;
  enabled?: boolean;
  passwordMinLength?: number;
  accessTokenLifespan?: number;
  sessionIdleTimeout?: number;
  sessionMaxLifespan?: number;
  bruteForceProtected?: boolean;
  maxLoginFailures?: number;
  lockoutDuration?: number;
  otpRequired?: boolean;
  emailVerificationRequired?: boolean;
  keyRotationDays?: number | null;
}

export abstract class RealmRepository {
  abstract findByName(name: string): Promise<Realm | null>;
  abstract list(): Promise<Realm[]>;
  abstract create(data: CreateRealmData): Promise<Realm>;
  abstract update(id: string, data: UpdateRealmData): Promise<Realm>;
  abstract delete(id: string): Promise<void>;
}
