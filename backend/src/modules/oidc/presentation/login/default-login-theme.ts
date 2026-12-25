import { Injectable } from '@nestjs/common';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import type { UiLocale } from '../../application/ui-locales.js';
import { escapeHtml } from './html.js';
import { LOGIN_MESSAGES } from './login-messages.js';
import {
  EmailChangedEmailModel,
  EmailContent,
  EmailUnverifiedPageModel,
  EmailVerificationEmailModel,
  EmailVerificationInvalidPageModel,
  EmailVerifiedPageModel,
  ErrorPageModel,
  ForgotPasswordPageModel,
  ForgotPasswordSentPageModel,
  LoginPageModel,
  LoginTheme,
  LogoutConfirmPageModel,
  OtpPageModel,
  OtpSetupPageModel,
  PasswordResetDonePageModel,
  PasswordResetEmailModel,
  PasswordResetInvalidPageModel,
  RecoveryCodesPageModel,
  ResetPasswordPageModel,
  SignedOutPageModel,
  VerifyEmailPageModel,
} from './login-theme.js';
import { qrCodeSvg } from './qr-code.js';

const STYLES = `
  :root { color-scheme: light dark; --background: light-dark(#fafaf9, #111111); --surface: light-dark(#ffffff, #191919); --foreground: light-dark(#1f1e1c, #ededed); --muted: light-dark(#6b6a66, #a1a1a1); --border: light-dark(#e2e1de, #2e2e2e); --border-strong: light-dark(#c9c8c4, #444444); --hover: light-dark(#3d3c39, #d4d4d4); --subtle: light-dark(#f4f3f1, #222222); --grid: light-dark(rgb(0 0 0 / 0.045), rgb(255 255 255 / 0.04)); --glow: light-dark(rgb(0 0 0 / 0.05), rgb(255 255 255 / 0.07)); --shadow: light-dark(0 1px 2px rgb(0 0 0 / 0.04), 0 12px 32px -12px rgb(0 0 0 / 0.12), 0 1px 2px rgb(0 0 0 / 0.4), 0 16px 40px -16px rgb(0 0 0 / 0.7)); }
  * { box-sizing: border-box; }
  html { background: var(--background); }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; padding: 32px 16px; color: var(--foreground); font: 14px/1.5 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", Inter, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; background: radial-gradient(ellipse 60% 45% at 50% 0%, var(--glow), transparent 70%), linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, var(--background); background-attachment: fixed; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
  .mark { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; background: var(--foreground); color: var(--background); }
  .mark svg { width: 20px; height: 20px; }
  main { width: 100%; max-width: 380px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 32px 28px 28px; box-shadow: var(--shadow); }
  .realm { display: flex; align-items: center; gap: 12px; margin: 0 0 24px; }
  .avatar { display: grid; place-items: center; flex-shrink: 0; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--subtle); font-size: 17px; font-weight: 600; }
  h1 { margin: 0; font-size: 1.25rem; line-height: 1.3; font-weight: 600; letter-spacing: -0.015em; }
  p.subtitle { margin: 2px 0 0; color: var(--muted); }
  label { display: block; margin: 16px 0 6px; font-weight: 500; }
  input { display: block; width: 100%; height: 40px; padding: 0 12px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--surface); color: var(--foreground); font: inherit; transition: border-color 120ms, box-shadow 120ms; }
  input:hover { border-color: var(--muted); }
  input:focus-visible { outline: none; border-color: var(--foreground); box-shadow: 0 0 0 3px color-mix(in srgb, var(--foreground) 18%, transparent); }
  input:-webkit-autofill { -webkit-text-fill-color: var(--foreground); box-shadow: 0 0 0 40px var(--surface) inset; }
  button { display: block; width: 100%; height: 40px; margin-top: 24px; border: 0; border-radius: 8px; background: var(--foreground); color: var(--background); font: inherit; font-weight: 600; cursor: pointer; transition: background-color 120ms, transform 120ms; }
  button:hover { background: var(--hover); }
  button:active { transform: translateY(1px); }
  button:focus-visible { outline: 2px solid var(--foreground); outline-offset: 2px; }
  .error { display: flex; align-items: flex-start; gap: 10px; margin: 0 0 4px; padding: 10px 12px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--subtle); }
  .error svg { flex-shrink: 0; width: 16px; height: 16px; margin-top: 2px; }
  p.hint { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
  p.step { margin: 0 0 12px; }
  .qr { display: block; width: 184px; height: 184px; margin: 0 auto 16px; border-radius: 8px; border: 1px solid var(--border); }
  .secret, .codes { font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .secret { display: block; margin: 4px 0 20px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--subtle); letter-spacing: 0.04em; overflow-wrap: anywhere; user-select: all; }
  ol.codes { display: grid; grid-template-columns: repeat(2, max-content); justify-content: space-around; gap: 6px 12px; margin: 0 0 12px; padding: 12px; font-size: 12px; list-style: none; border: 1px solid var(--border); border-radius: 8px; background: var(--subtle); user-select: all; }
  input.code { letter-spacing: 0.12em; font-variant-numeric: tabular-nums; }
  a { color: var(--foreground); text-underline-offset: 3px; }
  a:hover { color: var(--hover); }
  a:focus-visible { outline: 2px solid var(--foreground); outline-offset: 2px; border-radius: 2px; }
  p.aside { margin: 8px 0 0; text-align: right; font-size: 13px; }
  p.back { margin: 20px 0 0; text-align: center; font-size: 13px; }
  a.button { display: flex; align-items: center; justify-content: center; height: 40px; margin-top: 24px; border-radius: 8px; background: var(--foreground); color: var(--background); font-weight: 600; text-decoration: none; transition: background-color 120ms; }
  a.button:hover { background: var(--hover); color: var(--background); }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

const MARK_ICON = `<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4 29V15.5C4 8.87 9.37 3.5 16 3.5S28 8.87 28 15.5V29h-6.25V15.75a5.75 5.75 0 0 0-11.5 0V29H4Z"/><path opacity=".42" fill-rule="evenodd" d="M11.5 29V15.75a4.5 4.5 0 0 1 9 0V29h-1.1V15.75a3.4 3.4 0 0 0-6.8 0V29h-1.1Z"/><path d="M16 15a2.4 2.4 0 0 1 1.3 4.42l.7 4.83h-4l.7-4.83A2.4 2.4 0 0 1 16 15Z"/></svg>`;

const ERROR_ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.75v3.75M8 11.25v.01"/></svg>`;

@Injectable()
export class DefaultLoginTheme extends LoginTheme {
  loginPage(model: LoginPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    const realm = escapeHtml(model.realmDisplayName);
    const inputType =
      model.loginIdentifier === LoginIdentifier.EMAIL ? 'email' : 'text';
    const error = model.failed
      ? alert(t.failedSignIn)
      : model.expired
        ? alert(t.expiredSignIn)
        : '';

    return page(
      model.locale,
      t.signInTitle(model.realmDisplayName),
      `${realmHeader(model.realmDisplayName, t.signInTitle(realm), t.signInSubtitle)}
      ${error}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <label for="identifier">${t.identifierLabels[model.loginIdentifier]}</label>
        <input id="identifier" name="identifier" type="${inputType}" value="${escapeHtml(model.identifier)}" autocomplete="username" required autofocus>
        <label for="password">${t.passwordLabel}</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        ${model.forgotPasswordUrl ? `<p class="aside"><a href="${escapeHtml(model.forgotPasswordUrl)}">${t.forgotPasswordLink}</a></p>` : ''}
        <button type="submit">${t.signInButton}</button>
      </form>`,
    );
  }

  otpPage(model: OtpPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.otpTitle,
      `${realmHeader(model.realmDisplayName, t.otpTitle, t.otpSubtitle)}
      ${model.failed ? alert(t.otpFailed) : ''}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        ${codeField(t.otpLabel, 'one-time-code')}
        <p class="hint">${t.otpHint}</p>
        <button type="submit">${t.otpButton}</button>
      </form>`,
    );
  }

  otpSetupPage(model: OtpSetupPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.setupTitle,
      `${realmHeader(model.realmDisplayName, t.setupTitle, t.setupSubtitle(escapeHtml(model.realmDisplayName)))}
      ${model.failed ? alert(t.otpFailed) : ''}
      <p class="step">${t.setupScan}</p>
      ${qrCodeSvg(model.otpauthUri, escapeHtml(t.qrLabel))}
      <p class="hint">${t.setupManual}</p>
      <code class="secret">${escapeHtml(model.secret)}</code>
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <p class="step">${t.setupConfirm}</p>
        ${codeField(t.otpLabel, 'one-time-code')}
        <button type="submit">${t.setupButton}</button>
      </form>`,
    );
  }

  recoveryCodesPage(model: RecoveryCodesPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    const codes = model.codes
      .map((code) => `<li>${escapeHtml(code)}</li>`)
      .join('');
    return page(
      model.locale,
      t.recoveryTitle,
      `${realmHeader(model.realmDisplayName, t.recoveryTitle, t.recoverySubtitle)}
      <ol class="codes">${codes}</ol>
      <p class="hint">${t.recoveryWarning}</p>
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <button type="submit">${t.recoveryButton}</button>
      </form>`,
    );
  }

  logoutConfirmPage(model: LogoutConfirmPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.signOutTitle(model.realmDisplayName),
      `${realmHeader(model.realmDisplayName, t.signOutHeading, t.signOutQuestion(escapeHtml(model.realmDisplayName)))}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <button type="submit">${t.signOutButton}</button>
      </form>`,
    );
  }

  signedOutPage(model: SignedOutPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.signedOutTitle,
      realmHeader(
        model.realmDisplayName,
        t.signedOutHeading,
        t.signedOutBody(escapeHtml(model.realmDisplayName)),
      ),
    );
  }

  errorPage(model: ErrorPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.errorTitle,
      problem(t.errorHeading, t.rejections[model.reason]),
    );
  }

  forgotPasswordPage(model: ForgotPasswordPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    const inputType =
      model.loginIdentifier === LoginIdentifier.EMAIL ? 'email' : 'text';
    return page(
      model.locale,
      t.forgotTitle,
      `${realmHeader(model.realmDisplayName, t.forgotTitle, t.forgotSubtitle)}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <label for="identifier">${t.identifierLabels[model.loginIdentifier]}</label>
        <input id="identifier" name="identifier" type="${inputType}" autocomplete="username" required autofocus>
        <button type="submit">${t.forgotButton}</button>
      </form>
      ${backLink(model.signInUrl, t.backToSignIn)}`,
    );
  }

  forgotPasswordSentPage(model: ForgotPasswordSentPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.sentTitle,
      `${realmHeader(model.realmDisplayName, t.sentTitle, t.sentBody(model.lifetimeMinutes))}
      ${backLink(model.signInUrl, t.backToSignIn)}`,
    );
  }

  resetPasswordPage(model: ResetPasswordPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    const error =
      model.error === 'mismatch'
        ? alert(t.resetMismatch)
        : model.error === 'weak_password'
          ? alert(t.resetWeak(model.minLength, model.maxLength))
          : '';
    return page(
      model.locale,
      t.resetTitle,
      `${realmHeader(model.realmDisplayName, t.resetTitle, t.resetSubtitle(escapeHtml(model.realmDisplayName)))}
      ${error}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <input type="hidden" name="token" value="${escapeHtml(model.token)}">
        <label for="password">${t.newPasswordLabel}</label>
        <input id="password" name="password" type="password" autocomplete="new-password" minlength="${model.minLength}" maxlength="${model.maxLength}" required autofocus>
        <p class="hint">${t.passwordHint(model.minLength)}</p>
        <label for="confirmation">${t.confirmPasswordLabel}</label>
        <input id="confirmation" name="confirmation" type="password" autocomplete="new-password" required>
        <button type="submit">${t.resetButton}</button>
      </form>`,
    );
  }

  passwordResetDonePage(model: PasswordResetDonePageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.resetDoneTitle,
      `${realmHeader(model.realmDisplayName, t.resetDoneTitle, t.resetDoneBody)}
      ${
        model.signInUrl
          ? `<a class="button" href="${escapeHtml(model.signInUrl)}">${t.signInButton}</a>`
          : `<p class="hint">${t.resetDoneClose}</p>`
      }`,
    );
  }

  passwordResetInvalidPage(model: PasswordResetInvalidPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.resetInvalidTitle,
      problem(t.resetInvalidTitle, t.resetInvalidBody),
    );
  }

  passwordResetEmail(model: PasswordResetEmailModel): EmailContent {
    const t = LOGIN_MESSAGES[model.locale];
    return linkEmail(model.locale, t.emailSubject(model.realmDisplayName), {
      greeting: t.emailGreeting(model.username),
      intro: t.emailIntro(model.realmDisplayName),
      action: t.emailAction,
      link: model.link,
      notes: [t.emailExpiry(model.lifetimeMinutes), t.emailIgnore],
    });
  }

  emailUnverifiedPage(model: EmailUnverifiedPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.unverifiedTitle,
      `${realmHeader(model.realmDisplayName, t.unverifiedTitle, t.unverifiedBody(escapeHtml(model.email), model.lifetimeHours))}
      <a class="button" href="${escapeHtml(model.signInUrl)}">${t.unverifiedButton}</a>
      <p class="hint">${t.unverifiedHint}</p>`,
    );
  }

  verifyEmailPage(model: VerifyEmailPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.verifyTitle,
      `${realmHeader(model.realmDisplayName, t.verifyTitle, t.verifyBody(escapeHtml(model.email), escapeHtml(model.realmDisplayName)))}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <input type="hidden" name="token" value="${escapeHtml(model.token)}">
        <button type="submit">${t.verifyButton}</button>
      </form>`,
    );
  }

  emailVerifiedPage(model: EmailVerifiedPageModel): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.verifiedTitle,
      `${realmHeader(model.realmDisplayName, t.verifiedTitle, model.changed ? t.changedBody : t.verifiedBody)}
      <a class="button" href="${escapeHtml(model.signInUrl)}">${model.changed ? t.accountButton : t.signInButton}</a>`,
    );
  }

  emailVerificationInvalidPage(
    model: EmailVerificationInvalidPageModel,
  ): string {
    const t = LOGIN_MESSAGES[model.locale];
    return page(
      model.locale,
      t.verifyInvalidTitle,
      problem(t.verifyInvalidTitle, t.verifyInvalidBody),
    );
  }

  emailVerificationEmail(model: EmailVerificationEmailModel): EmailContent {
    const t = LOGIN_MESSAGES[model.locale];
    return linkEmail(
      model.locale,
      t.verifyEmailSubject(model.realmDisplayName),
      {
        greeting: t.emailGreeting(model.username),
        intro: model.requestedByUser
          ? t.requestedEmailIntro(model.realmDisplayName)
          : t.verifyEmailIntro(model.realmDisplayName),
        action: t.verifyEmailAction,
        link: model.link,
        notes: [
          t.verifyEmailExpiry(model.lifetimeHours),
          model.requestedByUser ? t.requestedEmailIgnore : t.verifyEmailIgnore,
        ],
      },
    );
  }

  emailChangedEmail(model: EmailChangedEmailModel): EmailContent {
    const t = LOGIN_MESSAGES[model.locale];
    return linkEmail(
      model.locale,
      t.changedEmailSubject(model.realmDisplayName),
      {
        greeting: t.emailGreeting(model.username),
        intro: t.changedEmailIntro(model.realmDisplayName),
        action: t.accountButton,
        link: model.accountUrl,
        notes: [t.changedEmailWarning],
      },
    );
  }
}

interface EmailParts {
  greeting: string;
  intro: string;
  action: string;
  link: string;
  notes: readonly string[];
}

function linkEmail(
  locale: UiLocale,
  subject: string,
  parts: EmailParts,
): EmailContent {
  return {
    subject,
    text: [
      parts.greeting,
      '',
      parts.intro,
      '',
      `${parts.action}: ${parts.link}`,
      '',
      ...parts.notes,
    ].join('\n'),
    html: emailHtml(locale, {
      greeting: escapeHtml(parts.greeting),
      intro: escapeHtml(parts.intro),
      action: escapeHtml(parts.action),
      link: escapeHtml(parts.link),
      notes: parts.notes.map((note) => escapeHtml(note)),
    }),
  };
}

function emailHtml(locale: UiLocale, parts: EmailParts): string {
  const muted = 'margin:0 0 8px;color:#6b6a66;font-size:13px;line-height:1.5';
  const notes = parts.notes
    .map((note) => `<p style="${muted}">${note}</p>`)
    .join('');
  return `<!doctype html>
<html lang="${locale}">
<body style="margin:0;padding:32px 16px;background:#fafaf9;color:#1f1e1c;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e1de;border-radius:12px"><tr><td style="padding:32px 28px">
      <p style="margin:0 0 24px;font-size:15px;font-weight:600">Gatehouse</p>
      <p style="margin:0 0 12px">${parts.greeting}</p>
      <p style="margin:0 0 24px">${parts.intro}</p>
      <p style="margin:0 0 24px"><a href="${parts.link}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#1f1e1c;color:#ffffff;font-weight:600;text-decoration:none">${parts.action}</a></p>
      ${notes}
      <p style="margin:16px 0 0;color:#6b6a66;font-size:12px;word-break:break-all">${parts.link}</p>
    </td></tr></table>
  </td></tr></table>
</body>
</html>`;
}

function problem(title: string, body: string): string {
  return `<div class="realm"><div class="avatar" aria-hidden="true">!</div><div><h1>${title}</h1><p class="subtitle">${body}</p></div></div>`;
}

function backLink(href: string, label: string): string {
  return `<p class="back"><a href="${escapeHtml(href)}">${label}</a></p>`;
}

function alert(message: string): string {
  return `<div class="error" role="alert">${ERROR_ICON}<span>${message}</span></div>`;
}

function codeField(label: string, autocomplete: string): string {
  return `<label for="code">${label}</label>
        <input id="code" class="code" name="code" type="text" inputmode="numeric" autocomplete="${autocomplete}" maxlength="32" required autofocus>`;
}

function realmHeader(realm: string, title: string, subtitle: string): string {
  const initial = escapeHtml(Array.from(realm.trim())[0]?.toUpperCase() ?? '?');
  return `<div class="realm"><div class="avatar" aria-hidden="true">${initial}</div><div><h1>${title}</h1><p class="subtitle">${subtitle}</p></div></div>`;
}

function page(locale: UiLocale, title: string, body: string): string {
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeHtml(title)}</title>
  <style>${STYLES}</style>
</head>
<body>
  <div class="brand"><span class="mark">${MARK_ICON}</span>Gatehouse</div>
  <main>
    ${body}
  </main>
</body>
</html>`;
}
