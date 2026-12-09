export interface LoginChallengeProps {
  id: string;
  realmId: string;
  userId: string;
  clientId: string;
  tokenHash: string;
  pendingOtpSecret: string | null;
  verifiedAt: Date | null;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export class LoginChallenge {
  readonly id: string;
  readonly realmId: string;
  readonly userId: string;
  readonly clientId: string;
  readonly tokenHash: string;
  readonly pendingOtpSecret: string | null;
  readonly verifiedAt: Date | null;
  readonly attempts: number;
  readonly expiresAt: Date;
  readonly createdAt: Date;

  constructor(props: LoginChallengeProps) {
    this.id = props.id;
    this.realmId = props.realmId;
    this.userId = props.userId;
    this.clientId = props.clientId;
    this.tokenHash = props.tokenHash;
    this.pendingOtpSecret = props.pendingOtpSecret;
    this.verifiedAt = props.verifiedAt;
    this.attempts = props.attempts;
    this.expiresAt = props.expiresAt;
    this.createdAt = props.createdAt;
  }

  isExpiredAt(now: Date): boolean {
    return now.getTime() >= this.expiresAt.getTime();
  }
}
