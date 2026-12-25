import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import type { RejectionReason } from '../../application/rejection-reason.js';
import type { UiLocale } from '../../application/ui-locales.js';

export interface LoginMessages {
  identifierLabels: Record<LoginIdentifier, string>;
  passwordLabel: string;
  signInTitle: (realm: string) => string;
  signInSubtitle: string;
  signInButton: string;
  failedSignIn: string;
  expiredSignIn: string;
  forgotPasswordLink: string;
  forgotTitle: string;
  forgotSubtitle: string;
  forgotButton: string;
  backToSignIn: string;
  sentTitle: string;
  sentBody: (minutes: number) => string;
  resetTitle: string;
  resetSubtitle: (realm: string) => string;
  newPasswordLabel: string;
  confirmPasswordLabel: string;
  passwordHint: (minLength: number) => string;
  resetButton: string;
  resetMismatch: string;
  resetWeak: (minLength: number, maxLength: number) => string;
  resetDoneTitle: string;
  resetDoneBody: string;
  resetDoneClose: string;
  resetInvalidTitle: string;
  resetInvalidBody: string;
  emailSubject: (realm: string) => string;
  emailGreeting: (username: string) => string;
  emailIntro: (realm: string) => string;
  emailAction: string;
  emailExpiry: (minutes: number) => string;
  emailIgnore: string;
  unverifiedTitle: string;
  unverifiedBody: (email: string, hours: number) => string;
  unverifiedHint: string;
  unverifiedButton: string;
  verifyTitle: string;
  verifyBody: (email: string, realm: string) => string;
  verifyButton: string;
  verifiedTitle: string;
  verifiedBody: string;
  verifyInvalidTitle: string;
  verifyInvalidBody: string;
  verifyEmailSubject: (realm: string) => string;
  verifyEmailIntro: (realm: string) => string;
  verifyEmailAction: string;
  verifyEmailExpiry: (hours: number) => string;
  verifyEmailIgnore: string;
  requestedEmailIntro: (realm: string) => string;
  requestedEmailIgnore: string;
  changedBody: string;
  accountButton: string;
  changedEmailSubject: (realm: string) => string;
  changedEmailIntro: (realm: string) => string;
  changedEmailWarning: string;
  otpTitle: string;
  otpSubtitle: string;
  otpLabel: string;
  otpHint: string;
  otpButton: string;
  otpFailed: string;
  setupTitle: string;
  setupSubtitle: (realm: string) => string;
  setupScan: string;
  setupManual: string;
  setupConfirm: string;
  setupButton: string;
  qrLabel: string;
  recoveryTitle: string;
  recoverySubtitle: string;
  recoveryWarning: string;
  recoveryButton: string;
  signOutTitle: (realm: string) => string;
  signOutHeading: string;
  signOutQuestion: (realm: string) => string;
  signOutButton: string;
  signedOutTitle: string;
  signedOutHeading: string;
  signedOutBody: (realm: string) => string;
  errorTitle: string;
  errorHeading: string;
  rejections: Record<RejectionReason, string>;
}

export const LOGIN_MESSAGES: Record<UiLocale, LoginMessages> = {
  'pt-BR': {
    identifierLabels: {
      [LoginIdentifier.USERNAME]: 'Usuário',
      [LoginIdentifier.EMAIL]: 'E-mail',
      [LoginIdentifier.USERNAME_OR_EMAIL]: 'Usuário ou e-mail',
    },
    passwordLabel: 'Senha',
    signInTitle: (realm) => `Entrar em ${realm}`,
    signInSubtitle: 'Informe seus dados para continuar.',
    signInButton: 'Entrar',
    failedSignIn:
      'Não foi possível entrar com esses dados. Confira e tente novamente.',
    expiredSignIn: 'Sua verificação expirou. Entre de novo.',
    forgotPasswordLink: 'Esqueci minha senha',
    forgotTitle: 'Redefinir senha',
    forgotSubtitle:
      'Informe seus dados e enviaremos um link para você criar uma nova senha.',
    forgotButton: 'Enviar link',
    backToSignIn: 'Voltar para o login',
    sentTitle: 'Confira seu e-mail',
    sentBody: (minutes) =>
      `Se existir uma conta com esses dados, enviamos um link para redefinir a senha. Ele vale por ${minutes} minutos.`,
    resetTitle: 'Crie uma nova senha',
    resetSubtitle: (realm) => `Para a sua conta em ${realm}.`,
    newPasswordLabel: 'Nova senha',
    confirmPasswordLabel: 'Confirme a nova senha',
    passwordHint: (minLength) => `Use pelo menos ${minLength} caracteres.`,
    resetButton: 'Salvar nova senha',
    resetMismatch: 'As senhas não são iguais.',
    resetWeak: (minLength, maxLength) =>
      `A senha precisa ter entre ${minLength} e ${maxLength} caracteres.`,
    resetDoneTitle: 'Senha alterada',
    resetDoneBody:
      'Sua senha foi alterada e você saiu da sua conta em todos os dispositivos.',
    resetDoneClose:
      'Você já pode fechar esta janela e entrar com a nova senha.',
    resetInvalidTitle: 'Link inválido',
    resetInvalidBody:
      'Este link para redefinir a senha expirou ou já foi usado. Peça um novo na página de login.',
    emailSubject: (realm) => `Redefinir sua senha de ${realm}`,
    emailGreeting: (username) => `Olá, ${username}.`,
    emailIntro: (realm) =>
      `Recebemos um pedido para redefinir a senha da sua conta em ${realm}.`,
    emailAction: 'Redefinir senha',
    emailExpiry: (minutes) =>
      `O link vale por ${minutes} minutos e só pode ser usado uma vez.`,
    emailIgnore:
      'Se não foi você, ignore este e-mail: sua senha continua a mesma.',
    unverifiedTitle: 'Confirme seu e-mail',
    unverifiedBody: (email, hours) =>
      `Enviamos um link para ${email}. Abra-o para confirmar que o e-mail é seu. Ele vale por ${hours} horas.`,
    unverifiedHint:
      'Não chegou? Olhe a caixa de spam ou, depois de um minuto, entre de novo para receber outro link.',
    unverifiedButton: 'Já confirmei, entrar',
    verifyTitle: 'Confirme seu e-mail',
    verifyBody: (email, realm) =>
      `Confirme que ${email} é o e-mail da sua conta em ${realm}.`,
    verifyButton: 'Confirmar e-mail',
    verifiedTitle: 'E-mail confirmado',
    verifiedBody: 'Agora você já pode entrar.',
    verifyInvalidTitle: 'Link inválido',
    verifyInvalidBody:
      'Este link para confirmar o e-mail expirou ou já foi usado. Entre de novo para receber outro, se ainda for preciso.',
    verifyEmailSubject: (realm) => `Confirme seu e-mail em ${realm}`,
    verifyEmailIntro: (realm) =>
      `Falta só confirmar que este e-mail é seu para entrar em ${realm}.`,
    verifyEmailAction: 'Confirmar e-mail',
    verifyEmailExpiry: (hours) =>
      `O link vale por ${hours} horas e só pode ser usado uma vez.`,
    verifyEmailIgnore: 'Se você não tentou entrar, ignore este e-mail.',
    requestedEmailIntro: (realm) =>
      `Confirme que este e-mail é seu para usá-lo na sua conta em ${realm}.`,
    requestedEmailIgnore:
      'Se você não pediu isso, ignore este e-mail. Nada muda sem a confirmação.',
    changedBody: 'Este é o novo e-mail da sua conta.',
    accountButton: 'Abrir minha conta',
    changedEmailSubject: (realm) => `O e-mail da sua conta em ${realm} mudou`,
    changedEmailIntro: (realm) =>
      `Sua conta em ${realm} agora usa outro e-mail, e este endereço deixou de valer para ela.`,
    changedEmailWarning:
      'Se não foi você, entre na sua conta, troque a senha e avise o administrador.',
    otpTitle: 'Verificação em duas etapas',
    otpSubtitle: 'Digite o código de 6 dígitos do seu app autenticador.',
    otpLabel: 'Código',
    otpHint: 'Sem o celular? Digite um dos seus códigos de recuperação.',
    otpButton: 'Verificar',
    otpFailed: 'Esse código não funcionou. Tente de novo.',
    setupTitle: 'Ative a verificação em duas etapas',
    setupSubtitle: (realm) => `${realm} pede um segundo passo para entrar.`,
    setupScan:
      'Escaneie o QR code com um app autenticador, como Google Authenticator, Authy ou 1Password.',
    setupManual: 'Não consegue escanear? Digite esta chave no app:',
    setupConfirm: 'Depois, digite o código de 6 dígitos que aparece no app.',
    setupButton: 'Ativar',
    qrLabel: 'QR code para o app autenticador',
    recoveryTitle: 'Guarde seus códigos de recuperação',
    recoverySubtitle:
      'Use um deles para entrar se perder o acesso ao app autenticador. Cada código funciona uma vez.',
    recoveryWarning:
      'Eles não vão aparecer de novo. Guarde em um lugar seguro, como um gerenciador de senhas.',
    recoveryButton: 'Já guardei, continuar',
    signOutTitle: (realm) => `Sair de ${realm}`,
    signOutHeading: 'Sair',
    signOutQuestion: (realm) => `Você quer sair de ${realm}?`,
    signOutButton: 'Sair',
    signedOutTitle: 'Você saiu',
    signedOutHeading: 'Você saiu da sua conta',
    signedOutBody: (realm) =>
      `Você já pode fechar esta janela. ${realm} não mantém mais a sua sessão.`,
    errorTitle: 'Erro ao entrar',
    errorHeading: 'Não conseguimos fazer o seu login',
    rejections: {
      unknown_realm: 'Este realm não existe.',
      unknown_client: 'Esta aplicação não está registrada neste realm.',
      unregistered_redirect_uri:
        'O endereço para onde esta aplicação pediu para voltar não está registrado.',
      invalid_logout_request: 'O pedido para sair não é válido.',
    },
  },
  en: {
    identifierLabels: {
      [LoginIdentifier.USERNAME]: 'Username',
      [LoginIdentifier.EMAIL]: 'Email',
      [LoginIdentifier.USERNAME_OR_EMAIL]: 'Username or email',
    },
    passwordLabel: 'Password',
    signInTitle: (realm) => `Sign in to ${realm}`,
    signInSubtitle: 'Enter your details to continue.',
    signInButton: 'Sign in',
    failedSignIn: 'Those credentials did not work. Check them and try again.',
    expiredSignIn: 'Your verification expired. Sign in again.',
    forgotPasswordLink: 'Forgot password?',
    forgotTitle: 'Reset your password',
    forgotSubtitle:
      'Enter your details and we will email you a link to choose a new password.',
    forgotButton: 'Send link',
    backToSignIn: 'Back to sign in',
    sentTitle: 'Check your email',
    sentBody: (minutes) =>
      `If an account matches, we sent a link to reset the password. It works for ${minutes} minutes.`,
    resetTitle: 'Choose a new password',
    resetSubtitle: (realm) => `For your account at ${realm}.`,
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'Confirm the new password',
    passwordHint: (minLength) => `Use at least ${minLength} characters.`,
    resetButton: 'Save new password',
    resetMismatch: 'The passwords do not match.',
    resetWeak: (minLength, maxLength) =>
      `The password must have between ${minLength} and ${maxLength} characters.`,
    resetDoneTitle: 'Password changed',
    resetDoneBody:
      'Your password was changed and you were signed out on every device.',
    resetDoneClose:
      'You can close this window and sign in with the new password.',
    resetInvalidTitle: 'Invalid link',
    resetInvalidBody:
      'This password reset link expired or was already used. Ask for a new one on the sign-in page.',
    emailSubject: (realm) => `Reset your ${realm} password`,
    emailGreeting: (username) => `Hi ${username},`,
    emailIntro: (realm) =>
      `We received a request to reset the password of your ${realm} account.`,
    emailAction: 'Reset password',
    emailExpiry: (minutes) =>
      `The link works for ${minutes} minutes and only once.`,
    emailIgnore:
      'If this was not you, ignore this email: your password stays the same.',
    unverifiedTitle: 'Confirm your email',
    unverifiedBody: (email, hours) =>
      `We sent a link to ${email}. Open it to confirm the address is yours. It works for ${hours} hours.`,
    unverifiedHint:
      'Nothing arrived? Check your spam folder or, after a minute, sign in again to get another link.',
    unverifiedButton: 'I confirmed it, sign in',
    verifyTitle: 'Confirm your email',
    verifyBody: (email, realm) =>
      `Confirm that ${email} is the email of your ${realm} account.`,
    verifyButton: 'Confirm email',
    verifiedTitle: 'Email confirmed',
    verifiedBody: 'You can sign in now.',
    verifyInvalidTitle: 'Invalid link',
    verifyInvalidBody:
      'This confirmation link expired or was already used. Sign in again to get another one if you still need it.',
    verifyEmailSubject: (realm) => `Confirm your email for ${realm}`,
    verifyEmailIntro: (realm) =>
      `Confirm that this address is yours to sign in to ${realm}.`,
    verifyEmailAction: 'Confirm email',
    verifyEmailExpiry: (hours) =>
      `The link works for ${hours} hours and only once.`,
    verifyEmailIgnore: 'If you did not try to sign in, ignore this email.',
    requestedEmailIntro: (realm) =>
      `Confirm that this email is yours to use it on your ${realm} account.`,
    requestedEmailIgnore:
      'If you did not ask for this, ignore this email. Nothing changes without the confirmation.',
    changedBody: 'This is the new email of your account.',
    accountButton: 'Open my account',
    changedEmailSubject: (realm) =>
      `The email of your ${realm} account changed`,
    changedEmailIntro: (realm) =>
      `Your ${realm} account now uses another email, and this address no longer works for it.`,
    changedEmailWarning:
      'If this was not you, open your account, change the password and tell the administrator.',
    otpTitle: 'Two-step verification',
    otpSubtitle: 'Enter the 6-digit code from your authenticator app.',
    otpLabel: 'Code',
    otpHint: 'No phone? Enter one of your recovery codes.',
    otpButton: 'Verify',
    otpFailed: 'That code did not work. Try again.',
    setupTitle: 'Turn on two-step verification',
    setupSubtitle: (realm) => `${realm} asks for a second step to sign in.`,
    setupScan:
      'Scan the QR code with an authenticator app such as Google Authenticator, Authy or 1Password.',
    setupManual: 'Cannot scan it? Type this key in the app:',
    setupConfirm: 'Then enter the 6-digit code the app shows.',
    setupButton: 'Turn on',
    qrLabel: 'QR code for the authenticator app',
    recoveryTitle: 'Save your recovery codes',
    recoverySubtitle:
      'Use one to sign in if you lose access to your authenticator app. Each code works once.',
    recoveryWarning:
      'They will not be shown again. Keep them somewhere safe, like a password manager.',
    recoveryButton: 'I saved them, continue',
    signOutTitle: (realm) => `Sign out of ${realm}`,
    signOutHeading: 'Sign out',
    signOutQuestion: (realm) => `Do you want to sign out of ${realm}?`,
    signOutButton: 'Sign out',
    signedOutTitle: 'Signed out',
    signedOutHeading: 'You are signed out',
    signedOutBody: (realm) =>
      `You can close this window. ${realm} no longer has your session.`,
    errorTitle: 'Sign-in error',
    errorHeading: 'We could not sign you in',
    rejections: {
      unknown_realm: 'This realm does not exist.',
      unknown_client: 'This application is not registered with this realm.',
      unregistered_redirect_uri:
        'The address this application asked to return to is not registered.',
      invalid_logout_request: 'The sign-out request is not valid.',
    },
  },
};
