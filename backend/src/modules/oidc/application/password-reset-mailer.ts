import type { UiLocale } from './ui-locales.js';

export interface PasswordResetMail {
  to: string;
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  link: string;
  lifetimeMinutes: number;
}

export abstract class PasswordResetMailer {
  abstract readonly enabled: boolean;
  abstract send(mail: PasswordResetMail): Promise<void>;
}
