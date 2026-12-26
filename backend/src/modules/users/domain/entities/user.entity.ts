export interface UserProps {
  id: string;
  realmId: string;
  username: string;
  name: string | null;
  email: string;
  emailVerified: boolean;
  passwordHash: string;
  enabled: boolean;
  loginFailures: number;
  lockedUntil: Date | null;
  otpSecret: string | null;
  otpLastUsedStep: number | null;
  anonymizedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  readonly id: string;
  readonly realmId: string;
  readonly username: string;
  readonly name: string | null;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly passwordHash: string;
  readonly enabled: boolean;
  readonly loginFailures: number;
  readonly lockedUntil: Date | null;
  readonly otpSecret: string | null;
  readonly otpLastUsedStep: number | null;
  readonly anonymizedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.realmId = props.realmId;
    this.username = props.username;
    this.name = props.name;
    this.email = props.email;
    this.emailVerified = props.emailVerified;
    this.passwordHash = props.passwordHash;
    this.enabled = props.enabled;
    this.loginFailures = props.loginFailures;
    this.lockedUntil = props.lockedUntil;
    this.otpSecret = props.otpSecret;
    this.otpLastUsedStep = props.otpLastUsedStep;
    this.anonymizedAt = props.anonymizedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get isAnonymized(): boolean {
    return this.anonymizedAt !== null;
  }

  get hasOtp(): boolean {
    return this.otpSecret !== null;
  }

  isLockedAt(now: Date): boolean {
    return this.lockedUntil !== null && this.lockedUntil > now;
  }
}
