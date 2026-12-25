export interface EmailVerificationTokenProps {
  id: string;
  realmId: string;
  userId: string;
  email: string;
  tokenHash: string;
  returnTo: string;
  expiresAt: Date;
  createdAt: Date;
}

export class EmailVerificationToken {
  readonly id: string;
  readonly realmId: string;
  readonly userId: string;
  readonly email: string;
  readonly tokenHash: string;
  readonly returnTo: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;

  constructor(props: EmailVerificationTokenProps) {
    this.id = props.id;
    this.realmId = props.realmId;
    this.userId = props.userId;
    this.email = props.email;
    this.tokenHash = props.tokenHash;
    this.returnTo = props.returnTo;
    this.expiresAt = props.expiresAt;
    this.createdAt = props.createdAt;
  }

  isExpiredAt(now: Date): boolean {
    return now.getTime() >= this.expiresAt.getTime();
  }
}
