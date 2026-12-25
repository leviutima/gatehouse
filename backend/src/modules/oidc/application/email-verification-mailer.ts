import type { UiLocale } from './ui-locales.js';

export interface EmailVerificationMail {
  to: string;
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  link: string;
  lifetimeHours: number;
}

export abstract class EmailVerificationMailer {
  abstract readonly enabled: boolean;
  abstract send(mail: EmailVerificationMail): Promise<void>;
}
