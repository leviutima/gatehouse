import { LoginIdentifier } from '../login-identifier.js';
import { LoginLockoutPolicy } from '../login-lockout-policy.js';
import { PasswordPolicy } from '../password-policy.js';

export const MASTER_REALM_NAME = 'master';

export interface RealmProps {
  id: string;
  name: string;
  displayName: string;
  enabled: boolean;
  loginIdentifier: LoginIdentifier;
  passwordMinLength: number;
  accessTokenLifespan: number;
  sessionIdleTimeout: number;
  sessionMaxLifespan: number;
  bruteForceProtected: boolean;
  maxLoginFailures: number;
  lockoutDuration: number;
  otpRequired: boolean;
  emailVerificationRequired: boolean;
  keyRotationDays: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Realm {
  readonly id: string;
  readonly name: string;
  readonly displayName: string;
  readonly enabled: boolean;
  readonly loginIdentifier: LoginIdentifier;
  readonly passwordMinLength: number;
  readonly accessTokenLifespan: number;
  readonly sessionIdleTimeout: number;
  readonly sessionMaxLifespan: number;
  readonly bruteForceProtected: boolean;
  readonly maxLoginFailures: number;
  readonly lockoutDuration: number;
  readonly otpRequired: boolean;
  readonly emailVerificationRequired: boolean;
  readonly keyRotationDays: number | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: RealmProps) {
    this.id = props.id;
    this.name = props.name;
    this.displayName = props.displayName;
    this.enabled = props.enabled;
    this.loginIdentifier = props.loginIdentifier;
    this.passwordMinLength = props.passwordMinLength;
    this.accessTokenLifespan = props.accessTokenLifespan;
    this.sessionIdleTimeout = props.sessionIdleTimeout;
    this.sessionMaxLifespan = props.sessionMaxLifespan;
    this.bruteForceProtected = props.bruteForceProtected;
    this.maxLoginFailures = props.maxLoginFailures;
    this.lockoutDuration = props.lockoutDuration;
    this.otpRequired = props.otpRequired;
    this.emailVerificationRequired = props.emailVerificationRequired;
    this.keyRotationDays = props.keyRotationDays;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get isMaster(): boolean {
    return this.name === MASTER_REALM_NAME;
  }

  get usesEmailAsUsername(): boolean {
    return this.loginIdentifier === LoginIdentifier.EMAIL;
  }

  get passwordPolicy(): PasswordPolicy {
    return new PasswordPolicy(this.passwordMinLength);
  }

  get loginLockout(): LoginLockoutPolicy | null {
    return this.bruteForceProtected
      ? new LoginLockoutPolicy(this.maxLoginFailures, this.lockoutDuration)
      : null;
  }
}
