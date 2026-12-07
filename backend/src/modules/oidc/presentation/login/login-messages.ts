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
