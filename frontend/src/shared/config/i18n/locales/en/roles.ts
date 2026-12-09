import type { Messages } from '../../resources/resources.ts'

export const roles: Messages['roles'] = {
  realmPage: {
    title: 'Realm roles',
    description:
      'Roles that apply to the whole realm. They go in the <code>realm_access</code> claim of every user token.',
  },
  table: {
    loading: 'Loading roles…',
    loadFailed: 'The roles could not be loaded.',
    empty: 'No roles yet.',
    name: 'Name',
    description: 'Description',
    actions: 'Actions',
    delete: 'Delete',
    deleteQuestion: 'Delete {{role}}?',
    deleteFailed: 'Could not delete.',
  },
  create: {
    name: 'Name',
    description: 'Description',
    submit: 'Create role',
    existsInRealm: 'This realm already has a role with this name.',
    existsInClient: 'This client already has a role with this name.',
    failed: 'The role could not be created.',
  },
}
