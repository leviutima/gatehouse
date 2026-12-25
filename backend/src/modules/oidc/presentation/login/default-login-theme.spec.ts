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
    forgotPasswordUrl: null,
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

  describe('password reset', () => {
    it('links to the forgot password page only when there is one', () => {
      expect(theme.loginPage(model)).not.toContain('Forgot password?');
      expect(
        theme.loginPage({
          ...model,
          forgotPasswordUrl: '/auth/forgot-password?client_id=web&a="1"',
        }),
      ).toContain(
        '<a href="/auth/forgot-password?client_id=web&amp;a=&quot;1&quot;">Forgot password?</a>',
      );
    });

    it('asks for the identifier with a CSRF-protected form and links back to sign in', () => {
      const html = theme.forgotPasswordPage({
        locale: 'pt-BR',
        realmDisplayName: 'Shop',
        loginIdentifier: LoginIdentifier.EMAIL,
        formAction: '/auth/forgot-password?client_id=web',
        csrfToken: 'csrf-1',
        signInUrl: '/auth?client_id=web',
      });

      expect(html).toContain(
        '<form method="post" action="/auth/forgot-password?client_id=web">',
      );
      expect(html).toContain('name="csrf_token" value="csrf-1"');
      expect(html).toContain('type="email"');
      expect(html).toContain('Enviar link');
      expect(html).toContain(
        '<a href="/auth?client_id=web">Voltar para o login</a>',
      );
    });

    it('says the same thing whether or not the account exists', () => {
      const html = theme.forgotPasswordSentPage({
        locale: 'en',
        realmDisplayName: 'Shop',
        lifetimeMinutes: 15,
        signInUrl: '/auth?client_id=web',
      });

      expect(html).toContain(
        'If an account matches, we sent a link to reset the password. It works for 15 minutes.',
      );
    });

    it('asks for the new password twice and carries the token in the form', () => {
      const html = theme.resetPasswordPage({
        locale: 'en',
        realmDisplayName: 'Shop',
        formAction: '/realms/shop/protocol/openid-connect/reset-password',
        csrfToken: 'csrf-1',
        token: 'token-"1"',
        minLength: 12,
        maxLength: 256,
        error: null,
      });

      expect(html).toContain(
        '<form method="post" action="/realms/shop/protocol/openid-connect/reset-password">',
      );
      expect(html).toContain('name="token" value="token-&quot;1&quot;"');
      expect(html).toContain('name="password" type="password"');
      expect(html).toContain('name="confirmation" type="password"');
      expect(html).toContain('autocomplete="new-password" minlength="12"');
      expect(html).toContain('Use at least 12 characters.');
      expect(html).not.toContain('role="alert"');
    });

    it('explains why the new password was not accepted', () => {
      const base = {
        locale: 'pt-BR' as const,
        realmDisplayName: 'Shop',
        formAction: '/reset-password',
        csrfToken: 'csrf-1',
        token: 'token-1',
        minLength: 12,
        maxLength: 256,
      };

      expect(theme.resetPasswordPage({ ...base, error: 'mismatch' })).toContain(
        'As senhas não são iguais.',
      );
      expect(
        theme.resetPasswordPage({ ...base, error: 'weak_password' }),
      ).toContain('A senha precisa ter entre 12 e 256 caracteres.');
    });

    it('sends the user back to sign in after the change, when it knows where', () => {
      expect(
        theme.passwordResetDonePage({
          locale: 'en',
          realmDisplayName: 'Shop',
          signInUrl: '/auth?client_id=web',
        }),
      ).toContain('<a class="button" href="/auth?client_id=web">Sign in</a>');
      expect(
        theme.passwordResetDonePage({
          locale: 'en',
          realmDisplayName: 'Shop',
          signInUrl: null,
        }),
      ).toContain('You can close this window');
    });

    it('tells that the link expired or was used', () => {
      expect(theme.passwordResetInvalidPage({ locale: 'pt-BR' })).toContain(
        'Este link para redefinir a senha expirou ou já foi usado.',
      );
    });

    it('writes the email as text and as escaped HTML', () => {
      const email = theme.passwordResetEmail({
        locale: 'en',
        realmDisplayName: '<Shop>',
        username: 'ana',
        link: 'https://auth.example.com/reset-password?token=a&b',
        lifetimeMinutes: 15,
      });

      expect(email.subject).toBe('Reset your <Shop> password');
      expect(email.text).toContain(
        'Reset password: https://auth.example.com/reset-password?token=a&b',
      );
      expect(email.text).toContain(
        'The link works for 15 minutes and only once.',
      );
      expect(email.html).toContain('<html lang="en">');
      expect(email.html).toContain(
        'href="https://auth.example.com/reset-password?token=a&amp;b"',
      );
      expect(email.html).toContain('your &lt;Shop&gt; account');
      expect(email.html).not.toContain('<Shop>');
    });
  });

  describe('email verification', () => {
    it('says where the link was sent and links back to sign in', () => {
      const html = theme.emailUnverifiedPage({
        locale: 'en',
        realmDisplayName: 'Shop',
        email: '<ana>@shop.example',
        lifetimeHours: 24,
        signInUrl: '/auth?a=1&b=2',
      });

      expect(html).toContain('We sent a link to &lt;ana&gt;@shop.example.');
      expect(html).toContain('It works for 24 hours.');
      expect(html).toContain('href="/auth?a=1&amp;b=2"');
    });

    it('confirms with a CSRF-protected form that carries the token', () => {
      const html = theme.verifyEmailPage({
        locale: 'pt-BR',
        realmDisplayName: 'Shop',
        formAction: '/verify-email',
        csrfToken: 'csrf-1',
        token: 'token-"1"',
        email: 'ana@shop.example',
      });

      expect(html).toContain('<form method="post" action="/verify-email">');
      expect(html).toContain('name="csrf_token" value="csrf-1"');
      expect(html).toContain('name="token" value="token-&quot;1&quot;"');
      expect(html).toContain('Confirme que ana@shop.example é o e-mail');
    });

    it('writes the email as text and as escaped HTML', () => {
      const email = theme.emailVerificationEmail({
        locale: 'en',
        realmDisplayName: '<Shop>',
        username: 'ana',
        link: 'https://auth.example.com/verify-email?token=a&b',
        requestedByUser: false,
        lifetimeHours: 24,
      });

      expect(email.subject).toBe('Confirm your email for <Shop>');
      expect(email.text).toContain(
        'Confirm email: https://auth.example.com/verify-email?token=a&b',
      );
      expect(email.html).toContain('sign in to &lt;Shop&gt;.');
      expect(email.html).not.toContain('<Shop>');
    });
  });
});
