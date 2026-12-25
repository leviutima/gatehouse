export interface PasswordResetTokenProps {
  id: string;
  realmId: string;
  userId: string;
  tokenHash: string;
  returnTo: string | null;
  expiresAt: Date;
  createdAt: Date;
}

export class PasswordResetToken {
  readonly id: string;
  readonly realmId: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly returnTo: string | null;
  readonly expiresAt: Date;
  readonly createdAt: Date;

  constructor(props: PasswordResetTokenProps) {
    this.id = props.id;
    this.realmId = props.realmId;
    this.userId = props.userId;
    this.tokenHash = props.tokenHash;
    this.returnTo = props.returnTo;
    this.expiresAt = props.expiresAt;
    this.createdAt = props.createdAt;
  }

  isExpiredAt(now: Date): boolean {
    return now.getTime() >= this.expiresAt.getTime();
  }
}
