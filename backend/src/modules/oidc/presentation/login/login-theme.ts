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
  forgotPasswordUrl: string | null;
}

export interface ForgotPasswordPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  loginIdentifier: LoginIdentifier;
  formAction: string;
  csrfToken: string;
  signInUrl: string;
}

export interface ForgotPasswordSentPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  lifetimeMinutes: number;
  signInUrl: string;
}

export type ResetPasswordError = 'mismatch' | 'weak_password';

export interface ResetPasswordPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  formAction: string;
  csrfToken: string;
  token: string;
  minLength: number;
  maxLength: number;
  error: ResetPasswordError | null;
}

export interface PasswordResetDonePageModel {
  locale: UiLocale;
  realmDisplayName: string;
  signInUrl: string | null;
}

export interface PasswordResetInvalidPageModel {
  locale: UiLocale;
}

export interface PasswordResetEmailModel {
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  link: string;
  lifetimeMinutes: number;
}

export interface EmailUnverifiedPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  email: string;
  lifetimeHours: number;
  signInUrl: string;
}

export interface VerifyEmailPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  formAction: string;
  csrfToken: string;
  token: string;
  email: string;
}

export interface EmailVerifiedPageModel {
  locale: UiLocale;
  realmDisplayName: string;
  signInUrl: string;
  changed: boolean;
}

export interface EmailVerificationInvalidPageModel {
  locale: UiLocale;
}

export interface EmailVerificationEmailModel {
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  link: string;
  lifetimeHours: number;
  requestedByUser: boolean;
}

export interface EmailChangedEmailModel {
  locale: UiLocale;
  realmDisplayName: string;
  username: string;
  accountUrl: string;
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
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
  abstract forgotPasswordPage(model: ForgotPasswordPageModel): string;
  abstract forgotPasswordSentPage(model: ForgotPasswordSentPageModel): string;
  abstract resetPasswordPage(model: ResetPasswordPageModel): string;
  abstract passwordResetDonePage(model: PasswordResetDonePageModel): string;
  abstract passwordResetInvalidPage(
    model: PasswordResetInvalidPageModel,
  ): string;
  abstract passwordResetEmail(model: PasswordResetEmailModel): EmailContent;
  abstract emailUnverifiedPage(model: EmailUnverifiedPageModel): string;
  abstract verifyEmailPage(model: VerifyEmailPageModel): string;
  abstract emailVerifiedPage(model: EmailVerifiedPageModel): string;
  abstract emailVerificationInvalidPage(
    model: EmailVerificationInvalidPageModel,
  ): string;
  abstract emailVerificationEmail(
    model: EmailVerificationEmailModel,
  ): EmailContent;
  abstract emailChangedEmail(model: EmailChangedEmailModel): EmailContent;
}
