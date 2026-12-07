import type { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import type { RejectionReason } from '../../application/rejection-reason.js';
import type { UiLocale } from '../../application/ui-locales.js';

export interface LoginPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  loginIdentifier: LoginIdentifier;
  formAction: string;
  csrfToken: string;
  identifier: string;
  failed: boolean;
  expired: boolean;
}

export interface OtpPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  formAction: string;
  csrfToken: string;
  failed: boolean;
}

export interface OtpSetupPageModel extends OtpPageModel {
  secret: string;
  otpauthUri: string;
}

export interface RecoveryCodesPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  formAction: string;
  csrfToken: string;
  codes: readonly string[];
}

export interface LogoutConfirmPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  formAction: string;
  csrfToken: string;
}

export interface SignedOutPageModel {
  locale: UiLocale;
  realmDisplayName: string;
}

export interface ErrorPageModel {
  locale: UiLocale;
  reason: RejectionReason;
}

export abstract class LoginTheme {
  abstract loginPage(model: LoginPageModel): string;
  abstract otpPage(model: OtpPageModel): string;
  abstract otpSetupPage(model: OtpSetupPageModel): string;
  abstract recoveryCodesPage(model: RecoveryCodesPageModel): string;
  abstract logoutConfirmPage(model: LogoutConfirmPageModel): string;
  abstract signedOutPage(model: SignedOutPageModel): string;
  abstract errorPage(model: ErrorPageModel): string;
}
