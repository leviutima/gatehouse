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
