import type { Messages } from '../../resources/resources.ts'

export const tips: Messages['tips'] = {
  keys: {
    rotate:
      'Creates a new key that signs right away. The current one turns passive: it keeps verifying the tokens it signed until they expire, then leaves the JWKS. Use it if you suspect the key leaked, or to rotate before the automatic rotation.',
    keyRotationEnabled:
      'On, the realm switches the signing key on its own at the interval below. Recommended: it limits the damage if a key leaks unnoticed.',
    keyRotationDays:
      'How many days the realm waits before switching keys on its own, the next time it signs a token. Shorter intervals expose fewer tokens to a leaked key; 90 days is a good default.',
  },
  realm: {
    name: 'The realm identifier in every URL, including the issuer that clients trust (/realms/<name>). Pick something short and stable: it cannot change, and changing the issuer would break every client.',
    displayName:
      'The friendly name shown to people, for example on the login page and in this console. You can change it at any time without affecting tokens or URLs.',
    loginIdentifier:
      'What users type to sign in. "Email" makes the email the unique identifier and drops usernames; "Username or email" is the most flexible. It cannot change after creation, so decide before adding users.',
    withAdmin:
      'Creates a user with the admin role of this realm, who can manage it without access to the master realm. Recommended when another team owns the realm.',
    adminUsername:
      'The username of the first admin. Use 3 to 64 letters, digits, dots, underscores or hyphens.',
    adminEmail:
      'The email of the first admin. It must be unique in the realm and can also be used to sign in, depending on the login identifier.',
    adminPassword:
      'The initial password of the first admin, checked against the realm password policy (at least 8 characters by default). Hand it over through a safe channel.',
    enabled:
      'When off, no user of this realm can sign in and every token it issued is rejected at once. Use it to suspend a realm temporarily; only master realm admins can change it.',
    passwordMinLength:
      'The shortest password accepted when a password is set or changed. Longer passwords resist guessing better; 12 or more is a good choice. Existing passwords keep working until they are changed.',
    bruteForce:
      'Locks an account temporarily after too many wrong passwords in a row. A locked user sees the normal wrong-password message, so attackers cannot tell which accounts exist or are locked. Keep it on unless another layer already limits login attempts.',
    maxLoginFailures:
      'How many wrong passwords in a row lock the account. Low values stop guessing sooner but lock out people who mistype; 5 to 10 is a common balance. A successful sign-in resets the count.',
    lockoutDuration:
      'How long the account stays locked, in minutes. Longer locks slow attackers down more, but legitimate users wait longer; an admin can unlock a user early from their user page.',
    otpRequired:
      'Makes every user of the realm use an authenticator app (TOTP) such as Google Authenticator, Authy or 1Password. Even with a leaked password, nobody gets in without the user’s phone. At the first sign-in the user scans a QR code and gets 10 single-use recovery codes.',
    emailVerificationRequired:
      'Only lets in users who confirmed their email. Needs an SMTP server configured in Gatehouse. Before turning it on, check the email of the other realm admins: anyone who cannot open the link is locked out until someone marks their email as verified on the user page.',
    accessTokenLifespan:
      'How many seconds APIs accept an access token. Short lifespans (5 to 15 minutes) limit the damage of a leaked token and make role changes apply sooner; refresh tokens keep users signed in meanwhile.',
    sessionIdleTimeout:
      'The sign-in session ends after this many seconds without activity, and its refresh tokens stop working. Shorter is safer on shared devices; it cannot exceed the session max lifespan.',
    sessionMaxLifespan:
      'The longest a sign-in session can last, active or not, in seconds. After it the user must sign in again, which bounds how long a stolen session stays useful.',
  },
  client: {
    clientId:
      'The identifier the application sends as client_id in every OAuth request. It is not a secret. Use a short, stable name like billing-api; it cannot change later.',
    name: 'A readable name for this client, shown in this console. It is not sent in OAuth requests and can change at any time.',
    type: 'Confidential clients run on a server and authenticate with a client secret. Public clients (SPAs, mobile and desktop apps) cannot keep a secret, so they have none and must use PKCE. The type cannot change after creation.',
    grants: {
      AUTHORIZATION_CODE:
        'The user signs in on the Gatehouse login page and the client exchanges the returned code for tokens. The standard for any app with users; it needs at least one redirect URI, and public clients must send PKCE.',
      REFRESH_TOKEN:
        'Lets the client get new access tokens without a new sign-in, until the session ends. Turn it on with authorization code to keep access tokens short.',
      CLIENT_CREDENTIALS:
        'The client gets tokens for itself, with no user, using its client secret. For service-to-service calls only; it requires a confidential client.',
    },
    redirectUris:
      'URLs Gatehouse may send the user back to with the authorization code, one per line. Use full HTTPS URLs and avoid broad entries: a loose redirect URI lets an attacker receive codes.',
    postLogoutRedirectUris:
      'Where Gatehouse may send the user after sign-out (post_logout_redirect_uri), one per line. URLs outside this list are refused, which prevents open redirects.',
    webOrigins:
      'Browser origins (scheme, host and port, no path) allowed to call Gatehouse endpoints such as token and userinfo through CORS, one per line. Needed for SPAs; leave empty for server-side clients.',
    requireDpop:
      'DPoP binds tokens to a key only the client holds, so a stolen token is useless without it. When on, Gatehouse refuses token requests without a valid DPoP proof; turn it on only if the client already sends DPoP proofs (RFC 9449).',
    nativeLogin:
      'For mobile apps you own. The app asks for the password and the code in its own screen and sends them straight to Gatehouse, which keeps the lockout, the two-step verification and the audit. Never turn it on for an app made by someone else.',
    enabled:
      'A disabled client cannot get new tokens or refresh existing ones. Use it to cut off an application quickly without losing its configuration.',
    secret:
      'Generates a new client secret and invalidates the old one at once, along with every token issued to this client. Rotate it when the secret may have leaked or someone who knew it leaves; update the service right away, because the new secret is shown only once.',
    revoke:
      'Invalidates every access token and refresh token issued to this client so far, so users must sign in again and services must request new tokens. Use it after a suspected leak; the client secret stays the same.',
    roles:
      'Roles that only make sense for this application, such as billing:read. They appear in the resource_access claim under this client ID; assign them on each user’s page.',
  },
  role: {
    name: 'The value that appears in tokens and that your services check. Use up to 64 letters, digits, dots, underscores, colons or hyphens, like orders:write. Pick a stable name: your services depend on it.',
    description:
      'An optional note explaining what the role grants, for other admins. It does not appear in tokens.',
  },
  user: {
    username:
      'The name the user signs in with. Use 3 to 64 letters, digits, dots, underscores or hyphens; it must be unique in the realm.',
    email:
      'Must be unique in the realm. Depending on the realm settings, the user can also sign in with it.',
    password:
      'The initial password, checked against the realm password policy. Hand it over through a safe channel; you can set a new one later on the user page.',
    enabled:
      'When off, the user cannot sign in, and their sessions and refresh tokens stop working at once. Use it to suspend access without losing the account’s roles.',
    emailVerified:
      'Records that the user proved they own this email. Turn it on only if you confirmed the address; applications may trust it through the email_verified claim.',
    setPassword:
      'Replaces the user’s password right away; the realm password policy applies. Tell the user through a safe channel.',
    realmRoles:
      'Realm roles apply to every client of the realm and appear in the realm_access claim. Changes reach new tokens only; tokens already issued keep their roles until they expire. The admin role gives full control of this realm.',
    clientRoles:
      'Roles defined by one client, visible only in that client’s tokens (resource_access). Choose the client, then assign its roles.',
    anonymize:
      'Use it for an erasure request when apps still store the user id (sub): the id keeps existing, but no longer identifies anyone.',
    delete:
      'Use it for an erasure request when nothing needs the user id anymore. To only suspend access, disable the user instead.',
    endAllSessions:
      'Signs the user out of every device: their access and refresh tokens stop at once, and they must sign in again. Use it if you suspect the account was compromised, together with a password change.',
    resetOtp:
      'Deletes the user’s authenticator app and recovery codes. Use it when they lose their phone. If the realm requires MFA, they set up a new app at the next sign-in; otherwise they sign in with the password only. Confirm the user’s identity first.',
    unlock:
      'Ends the lock now and resets the failure count, so the user can sign in right away. First make sure the attempts came from the user, not from an attacker.',
  },
}
