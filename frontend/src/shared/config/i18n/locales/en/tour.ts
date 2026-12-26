import type { Messages } from '../../resources/resources.ts'

export const tour: Messages['tour'] = {
  button: 'Tour',
  start: 'Take the console tour',
  close: 'Close the tour',
  progress: '{{step, number}} of {{total, number}}',
  begin: 'Start the tour',
  notNow: 'Not now',
  back: 'Back',
  next: 'Next',
  done: 'Finish',
  createRealm: 'Create a realm',
  smallScreen: 'It does not show here on this small screen: look in the menu at the top or use a computer.',
  steps: {
    welcome: {
      title: 'Get to know Gatehouse',
      body: 'In a few minutes you visit each screen and learn what it is for.\n\nThe tour only shows, nothing is changed. Use the buttons or the arrow keys, and Esc to leave.',
    },
    realms: {
      title: 'Realms: one space for each product',
      body: 'A realm holds users, apps and sign-in rules that never mix with the others.\n\nThe master realm is special: it holds the Gatehouse administrators. We will use it as the example.',
    },
    createRealm: {
      title: 'Create a realm for your apps',
      body: 'Keep master for administration only. For your own systems, create a separate realm with a short name such as "shop" or "company".',
    },
    realmSwitcher: {
      title: 'Switch realms here',
      body: 'The side menu always shows the realm picked in this field. Before you create a user or a client, check that you are in the right realm.',
    },
    clients: {
      title: 'Clients: the apps that sign people in',
      body: 'Every site, app or API that uses Gatehouse is a client. A new app always starts with this button.',
    },
    clientType: {
      title: 'What kind of app is it?',
      body: 'Confidential is for apps with a server. It gets a secret that is shown only once, so save it right away.\n\nPublic is for sites without a server and mobile apps, which cannot hide a secret.',
    },
    clientGrants: {
      title: 'How the app gets its tokens',
      body: 'For an app that people sign in to, tick Authorization code. Refresh token keeps them from having to sign in again all the time.\n\nClient credentials is only for a server that calls an API by itself, with nobody signed in.',
    },
    clientUrls: {
      title: 'Where people go back to after signing in',
      body: 'In Redirect URIs, enter the exact address of your app that receives the sign-in, such as https://shop.com/callback.\n\nIf the sign-in shows a redirect_uri error, the address here differs from the one the app sent.',
    },
    issuer: {
      title: 'The address your app needs',
      body: 'Copy the issuer and paste it in the OpenID Connect settings of the app, along with the client ID. Most libraries find out the rest by themselves.',
    },
    users: {
      title: 'Users: who can sign in',
      body: 'Create the person once and they sign in to every app of this realm with the same password. The search finds them by name, username or email.',
    },
    userStatus: {
      title: 'Someone cannot sign in?',
      body: 'Open the user and look here first. If they got the password wrong too many times, a button to unlock them at once shows up.\n\nDisabling blocks the sign-in without deleting the account.',
    },
    userPassword: {
      title: 'Set a new password',
      body: 'For someone who forgot the password, set another one here and tell them. Gatehouse never shows the current password.\n\nTo change your own, prefer your profile, which also signs out the other devices.',
    },
    userRoles: {
      title: 'Give the person permissions',
      body: 'Pick the roles they should have. In master, the admin role opens this whole console, so give it only to people who run Gatehouse.',
    },
    roles: {
      title: 'Roles: what each person can do',
      body: 'A role is just a name, such as "manager". It travels inside the token, and your app decides what it allows.\n\nRoles created here are valid in the whole realm. The ones of a single app live on the page of the client.',
    },
    keys: {
      title: 'Keys: they take care of themselves',
      body: 'They sign the tokens, which is how apps know that a sign-in is genuine. They rotate automatically.\n\nRotate by hand only if you think a key has leaked.',
    },
    audit: {
      title: 'Audit log: what happened and when',
      body: 'Sign-ins, wrong passwords and everything administrators changed, with time and device. It is the first place to look into something odd.',
    },
    lockout: {
      title: 'Lockout against password guessing',
      body: 'In the realm settings, you decide how many wrong passwords lock the account and for how long. The default is 5 mistakes and 15 minutes.',
    },
    mfa: {
      title: 'Require two-step verification',
      body: 'When on, everyone in the realm needs a code from their phone besides the password. Whoever does not have it yet sets it up on the next sign-in.\n\nNothing on this page applies until you save.',
    },
    profile: {
      title: 'Your profile',
      body: 'Click your name to change your password, turn on two-step verification and see where your account is signed in.',
    },
    again: {
      title: 'Take the tour again anytime',
      body: 'This button opens the tour again. And in the forms, the information icon next to each field explains what it does.',
    },
    finish: {
      title: 'To connect your first app',
      body: '1. Create a realm.\n2. In it, create a client with the address of the app.\n3. Create a user to test with.\n4. Put the issuer and the client ID in the app and sign in.',
    },
  },
}
