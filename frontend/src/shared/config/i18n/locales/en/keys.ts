import type { Messages } from '../../resources/resources.ts'

export const keys: Messages['keys'] = {
  page: {
    title: 'Signing keys',
    description:
      'The active key signs the realm’s tokens. Rotating makes a new key sign, while the old one keeps verifying the tokens it issued until they expire, then leaves the JWKS on its own.',
  },
  table: {
    loading: 'Loading the keys…',
    loadFailed: 'The keys could not be loaded.',
    kid: 'Key ID (kid)',
    status: 'Status',
    createdAt: 'Created',
    retireAt: 'Leaves the JWKS',
    actions: 'Actions',
    active: 'Active',
    passive: 'Passive',
    signing: 'Signing',
  },
  rotate: 'Rotate now',
  rotateFailed: 'The key could not be rotated.',
  revoke: 'Revoke',
  revokeQuestion: 'Revoke this key? The tokens it signed stop working at once.',
  revokeFailed: 'The key could not be revoked.',
}
