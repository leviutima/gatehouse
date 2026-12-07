import { Injectable } from '@nestjs/common';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import { escapeHtml } from './html.js';
import {
  ErrorPageModel,
  LoginPageModel,
  LoginTheme,
  LogoutConfirmPageModel,
  SignedOutPageModel,
} from './login-theme.js';

const IDENTIFIER_LABELS: Record<LoginIdentifier, string> = {
  [LoginIdentifier.USERNAME]: 'Username',
  [LoginIdentifier.EMAIL]: 'Email',
  [LoginIdentifier.USERNAME_OR_EMAIL]: 'Username or email',
};

const STYLES = `
  :root { color-scheme: light dark; --background: light-dark(#fafaf9, #111111); --surface: light-dark(#ffffff, #191919); --foreground: light-dark(#1f1e1c, #ededed); --muted: light-dark(#6b6a66, #a1a1a1); --border: light-dark(#e2e1de, #2e2e2e); --border-strong: light-dark(#c9c8c4, #444444); --hover: light-dark(#3d3c39, #d4d4d4); --subtle: light-dark(#f4f3f1, #222222); --grid: light-dark(rgb(0 0 0 / 0.045), rgb(255 255 255 / 0.04)); --glow: light-dark(rgb(0 0 0 / 0.05), rgb(255 255 255 / 0.07)); --shadow: light-dark(0 1px 2px rgb(0 0 0 / 0.04), 0 12px 32px -12px rgb(0 0 0 / 0.12), 0 1px 2px rgb(0 0 0 / 0.4), 0 16px 40px -16px rgb(0 0 0 / 0.7)); }
  * { box-sizing: border-box; }
  html { background: var(--background); }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; padding: 32px 16px; color: var(--foreground); font: 14px/1.5 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", Inter, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; background: radial-gradient(ellipse 60% 45% at 50% 0%, var(--glow), transparent 70%), linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, var(--background); background-attachment: fixed; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
  .mark { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; background: var(--foreground); color: var(--background); }
  .mark svg { width: 18px; height: 18px; }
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
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

const SHIELD_PATH = `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>`;

const MARK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHIELD_PATH}<path d="m9 12 2 2 4-4"/></svg>`;

const ERROR_ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.75v3.75M8 11.25v.01"/></svg>`;

@Injectable()
export class DefaultLoginTheme extends LoginTheme {
  loginPage(model: LoginPageModel): string {
    const label = IDENTIFIER_LABELS[model.loginIdentifier];
    const inputType =
      model.loginIdentifier === LoginIdentifier.EMAIL ? 'email' : 'text';
    const error = model.failed
      ? `<div class="error" role="alert">${ERROR_ICON}<span>Those credentials did not work. Check them and try again.</span></div>`
      : '';

    return page(
      `Sign in to ${model.realmDisplayName}`,
      `${realmHeader(model.realmDisplayName, `Sign in to ${escapeHtml(model.realmDisplayName)}`, 'Enter your details to continue.')}
      ${error}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <label for="identifier">${label}</label>
        <input id="identifier" name="identifier" type="${inputType}" value="${escapeHtml(model.identifier)}" autocomplete="username" required autofocus>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button type="submit">Sign in</button>
      </form>`,
    );
  }

  logoutConfirmPage(model: LogoutConfirmPageModel): string {
    return page(
      `Sign out of ${model.realmDisplayName}`,
      `${realmHeader(model.realmDisplayName, 'Sign out', `Do you want to sign out of ${escapeHtml(model.realmDisplayName)}?`)}
      <form method="post" action="${escapeHtml(model.formAction)}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(model.csrfToken)}">
        <button type="submit">Sign out</button>
      </form>`,
    );
  }

  signedOutPage(model: SignedOutPageModel): string {
    return page(
      'Signed out',
      realmHeader(
        model.realmDisplayName,
        'You are signed out',
        `You can close this window. ${escapeHtml(model.realmDisplayName)} no longer has your session.`,
      ),
    );
  }

  errorPage(model: ErrorPageModel): string {
    return page(
      'Sign-in error',
      `<div class="realm"><div class="avatar" aria-hidden="true">!</div><div><h1>We could not sign you in</h1><p class="subtitle">${escapeHtml(model.message)}</p></div></div>`,
    );
  }
}

function realmHeader(realm: string, title: string, subtitle: string): string {
  const initial = escapeHtml(Array.from(realm.trim())[0]?.toUpperCase() ?? '?');
  return `<div class="realm"><div class="avatar" aria-hidden="true">${initial}</div><div><h1>${title}</h1><p class="subtitle">${subtitle}</p></div></div>`;
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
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
