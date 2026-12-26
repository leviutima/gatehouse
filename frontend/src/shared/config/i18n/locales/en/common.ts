import type { Messages } from '../../resources/resources.ts'

export const common: Messages['common'] = {
  appName: 'Gatehouse',
  adminConsole: 'Admin console',
  console: 'Console',
  saveChanges: 'Save changes',
  saved: 'Saved.',
  confirm: 'Confirm',
  cancel: 'Cancel',
  tryAgain: 'Try again',
  copied: 'Copied',
  enabled: 'Enabled',
  disabled: 'Disabled',
  locked: 'Locked',
  empty: '—',
  moreAbout: 'More about {{label}}',
  filtered: '{{shown, number}} of {{total}}',
  clearFilter: 'Clear filter',
  pager: {
    label: 'Pages',
    first: 'First',
    previous: 'Previous',
    next: 'Next',
    last: 'Last',
    pageOf: 'Page {{page, number}} of {{pages, number}}',
  },
  secret: {
    title: 'Copy the secret now',
    body: 'Gatehouse keeps only its hash, so it cannot show this secret again.',
    copy: 'Copy the secret',
  },
}
