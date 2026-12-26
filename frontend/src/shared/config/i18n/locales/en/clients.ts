import type { Messages } from '../../resources/resources.ts'

export const clients: Messages['clients'] = {
  list: {
    title: 'Clients',
    description: 'Applications that sign users in or call APIs through this realm.',
    create: 'New client',
    loading: 'Loading clients…',
    loadFailed: 'The clients could not be loaded.',
    empty: 'No clients yet.',
    clientId: 'Client ID',
    name: 'Name',
    type: 'Type',
    status: 'Status',
  },
  types: {
    PUBLIC: 'Public',
    CONFIDENTIAL: 'Confidential',
  },
  page: {
    loading: 'Loading client…',
    notFound: 'There is no client called {{clientId}}.',
    loadFailed: 'The client could not be loaded.',
    secretTitle: 'Client secret',
    secretDescription:
      'The password this client uses to get tokens. Gatehouse only stores its hash.',
    tokensTitle: 'Tokens',
    tokensDescription:
      'Revoke every access token and refresh token this client has received so far. The client secret stays the same.',
    rolesTitle: 'Client roles',
    rolesDescription:
      'Roles that only mean something to this client. They go in <code>resource_access.{{clientId}}</code> of the tokens this client receives.',
  },
  create: {
    title: 'New client',
    created: 'Client <code>{{clientId}}</code> created',
    open: 'Open the client',
    publicNoSecret:
      'Public clients have no client secret. They must use PKCE to protect the authorization code.',
    submit: 'Create client',
    failed: 'The client could not be created.',
    exists: 'This realm already has a client with this client ID.',
  },
  form: {
    identityTitle: 'Identity',
    identityDescription: 'How the client introduces itself in OAuth requests.',
    clientId: 'Client ID',
    clientIdHintCreate: 'Sent as client_id. Cannot change later.',
    clientIdHintEdit: 'Cannot change after creation.',
    name: 'Name',
    namePlaceholder: 'Billing service',
    type: 'Client type',
    typeConfidential: 'Confidential: runs on a server and keeps a client secret',
    typePublic: 'Public: runs in a browser or an app and cannot keep a secret',
    typeFixed: '{{type}}. Cannot change after creation.',
    grantsTitle: 'Grant types',
    grantsDescription: 'The ways this client is allowed to get tokens.',
    grants: {
      AUTHORIZATION_CODE: {
        label: 'Authorization code',
        hint: 'Users sign in through the Gatehouse login page.',
      },
      REFRESH_TOKEN: {
        label: 'Refresh token',
        hint: 'Renews user tokens without a new sign-in.',
      },
      CLIENT_CREDENTIALS: {
        label: 'Client credentials',
        hint: 'A service calls APIs as itself, without a user.',
      },
    },
    urlsTitle: 'URLs',
    urlsDescription:
      'Where Gatehouse may send users back, and which browser origins may call it. One per line.',
    redirectUris: 'Redirect URIs',
    redirectUrisHint: 'Required with the authorization code grant.',
    postLogoutRedirectUris: 'Post-logout redirect URIs',
    webOrigins: 'Web origins',
    webOriginsHint: 'Allowed to call the token, userinfo and admin endpoints (CORS).',
    bindingTitle: 'Token binding',
    bindingDescription:
      'Ties tokens to a key the client holds, so a stolen token is useless without that key.',
    requireDpop: 'Require DPoP',
    requireDpopHelp:
      'Gatehouse refuses tokens to this client unless every token request carries a DPoP proof of possession of its key (RFC 9449). Turn on only if the client sends DPoP proofs.',
    nativeTitle: 'Mobile app',
    nativeDescription: 'How people sign in to an app you made.',
    nativeLogin: 'Sign-in inside the app',
    nativeLoginHelp:
      'The app shows its own sign-in screen instead of opening the Gatehouse page. Turn on only for apps you made: the app sees the password.',
    statusTitle: 'Status',
    statusDescription: 'A disabled client cannot get new tokens or refresh old ones.',
    enabled: 'Enabled',
    failed: 'The client could not be saved.',
  },
  secret: {
    body: 'A new client secret replaces the current one at once and revokes every token this client has received. Services still using the old secret stop getting tokens.',
    action: 'Generate a new secret',
    question: 'Replace the current secret?',
    failure: 'Could not generate a secret.',
  },
  delete: {
    title: 'Danger zone',
    description: 'Actions that cannot be undone.',
    body: 'Deletes the client with its roles, codes and tokens. The apps using this client stop working at once.',
    action: 'Delete client',
    question: 'Delete {{clientId}} for good?',
    failed: 'The client could not be deleted.',
    protected:
      'Gatehouse itself signs in through this client. Without it, nobody could open the console or the account page, so it cannot be deleted.',
  },
  revoke: {
    body: 'Everyone signed in through this client has to sign in again, and services using client credentials have to request a new token. Tokens issued afterwards work normally.',
    lastRevoked: 'Last revoked:',
    never: 'never',
    consoleTitle: 'The console signs in through this client',
    consoleBody:
      'Revoking its tokens signs you out as well, along with every other administrator. The console then sends you to the login page.',
    doneSelf: 'Tokens revoked. Signing you out…',
    doneOthers: 'Every token issued until now was revoked.',
    action: 'Revoke all tokens',
    questionSelf: 'Revoke all tokens and sign yourself out?',
    questionOthers: 'Sign everyone out of this client?',
    failure: 'Could not revoke the tokens.',
  },
}
