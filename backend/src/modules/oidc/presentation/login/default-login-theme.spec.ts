import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import { DefaultLoginTheme } from './default-login-theme.js';
import type { LoginPageModel } from './login-theme.js';

describe('DefaultLoginTheme', () => {
  const theme = new DefaultLoginTheme();
  const model: LoginPageModel = {
    locale: 'en',
    realmDisplayName: 'Shop',
    loginIdentifier: LoginIdentifier.USERNAME_OR_EMAIL,
    formAction: '/realms/shop/protocol/openid-connect/auth?client_id=web',
    csrfToken: 'csrf-1',
    identifier: '',
    failed: false,
    expired: false,
  };

  it('renders a form posting the credentials and the CSRF token', () => {
    const html = theme.loginPage(model);

    expect(html).toContain(
      '<form method="post" action="/realms/shop/protocol/openid-connect/auth?client_id=web">',
    );
    expect(html).toContain('name="csrf_token" value="csrf-1"');
    expect(html).toContain('name="identifier"');
    expect(html).toContain('type="password"');
    expect(html).not.toContain('role="alert"');
  });

  it('labels the identifier after the realm login identifier', () => {
    expect(
      theme.loginPage({ ...model, loginIdentifier: LoginIdentifier.EMAIL }),
    ).toContain('type="email"');
  });

  it('shows one message for every failed sign-in', () => {
    expect(theme.loginPage({ ...model, failed: true })).toContain(
      'Those credentials did not work. Check them and try again.',
    );
  });

  it('speaks the language of the page and declares it', () => {
    const html = theme.loginPage({ ...model, locale: 'pt-BR', failed: true });

    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('Entrar em Shop');
    expect(html).toContain('<label for="identifier">Usuário ou e-mail</label>');
    expect(html).toContain('<label for="password">Senha</label>');
    expect(html).toContain(
      'Não foi possível entrar com esses dados. Confira e tente novamente.',
    );
  });

  it('shows the realm initial next to the title', () => {
    expect(theme.loginPage({ ...model, realmDisplayName: ' shop' })).toContain(
      '<div class="avatar" aria-hidden="true">S</div>',
    );
  });

  it('escapes everything that comes from outside', () => {
    const html = theme.loginPage({
      ...model,
      realmDisplayName: '<script>alert(1)</script>',
      identifier: '"><img src=x onerror=alert(1)>',
      formAction: '/auth?a=1&b="2"',
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('action="/auth?a=1&amp;b=&quot;2&quot;"');
  });

  it('asks to sign in again when the verification expired', () => {
    expect(theme.loginPage({ ...model, expired: true })).toContain(
      'Your verification expired. Sign in again.',
    );
  });

  describe('second factor', () => {
    const otp = {
      locale: 'en' as const,
      realmDisplayName: 'Shop',
      formAction: '/realms/shop/protocol/openid-connect/auth/otp?client_id=web',
      csrfToken: 'csrf-1',
      failed: false,
    };

    it('asks for the code in a CSRF-protected form', () => {
      const html = theme.otpPage(otp);

      expect(html).toContain(
        '<form method="post" action="/realms/shop/protocol/openid-connect/auth/otp?client_id=web">',
      );
      expect(html).toContain('name="csrf_token" value="csrf-1"');
      expect(html).toContain('name="code"');
      expect(html).toContain('autocomplete="one-time-code"');
      expect(html).not.toContain('role="alert"');
    });

    it('says when the code did not work', () => {
      expect(theme.otpPage({ ...otp, failed: true })).toContain(
        'That code did not work. Try again.',
      );
    });

    it('shows the QR code and the key to type by hand when setting up', () => {
      const html = theme.otpSetupPage({
        ...otp,
        locale: 'pt-BR',
        secret: 'JBSWY3DPEHPK3PXP',
        otpauthUri: 'otpauth://totp/Shop:ana?secret=JBSWY3DPEHPK3PXP',
      });

      expect(html).toContain('<svg class="qr"');
      expect(html).toContain('<code class="secret">JBSWY3DPEHPK3PXP</code>');
      expect(html).toContain('Ative a verificação em duas etapas');
    });

    it('lists the recovery codes and continues with a CSRF-protected form', () => {
      const html = theme.recoveryCodesPage({
        locale: 'en',
        realmDisplayName: 'Shop',
        formAction: '/otp',
        csrfToken: 'csrf-1',
        codes: ['aaaa-bbbb-cccc-dddd', '<b>'],
      });

      expect(html).toContain('<li>aaaa-bbbb-cccc-dddd</li>');
      expect(html).toContain('<li>&lt;b&gt;</li>');
      expect(html).toContain('<form method="post" action="/otp">');
      expect(html).toContain('They will not be shown again.');
    });
  });

  it('asks for confirmation with a CSRF-protected form before signing out', () => {
    const html = theme.logoutConfirmPage({
      locale: 'en',
      realmDisplayName: '<Shop>',
      formAction: '/logout?state=1',
      csrfToken: 'csrf-1',
    });

    expect(html).toContain('<form method="post" action="/logout?state=1">');
    expect(html).toContain('name="csrf_token" value="csrf-1"');
    expect(html).toContain('&lt;Shop&gt;');
  });

  it('confirms the user is signed out', () => {
    expect(
      theme.signedOutPage({ locale: 'pt-BR', realmDisplayName: 'Shop' }),
    ).toContain('Você saiu da sua conta');
  });

  it('explains why the request was rejected in the page language', () => {
    expect(
      theme.errorPage({ locale: 'en', reason: 'unregistered_redirect_uri' }),
    ).toContain(
      'The address this application asked to return to is not registered.',
    );
    expect(
      theme.errorPage({ locale: 'pt-BR', reason: 'unknown_client' }),
    ).toContain('Esta aplicação não está registrada neste realm.');
  });
});
