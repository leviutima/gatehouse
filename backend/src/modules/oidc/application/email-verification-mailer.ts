import type { UiLocale } from './ui-locales.js';

export interface EmailVerificationMail {
  to: string;
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  link: string;
  lifetimeHours: number;
  requestedByUser: boolean;
}

export interface EmailChangedMail {
  to: string;
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  accountUrl: string;
}

export abstract class EmailVerificationMailer {
  abstract readonly enabled: boolean;
  abstract send(mail: EmailVerificationMail): Promise<void>;
  abstract sendChanged(mail: EmailChangedMail): Promise<void>;
}
