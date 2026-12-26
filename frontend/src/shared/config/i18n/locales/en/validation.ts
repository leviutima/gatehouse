import type { Messages } from '../../resources/resources.ts'

export const validation: Messages['validation'] = {
  enterClientId: 'Enter a client ID.',
  enterName: 'Enter a name.',
  pickGrant: 'Pick at least one grant type.',
  enterDisplayName: 'Enter a display name.',
  enterUsername: 'Enter a username.',
  enterValidEmail: 'Enter a valid email.',
  enterPassword: 'Enter a password.',
  passwordsDiffer: 'The passwords do not match.',
  enterOtpCode: 'Enter the 6 digits of the code.',
  roleNamePattern:
    'Use up to 64 letters, digits, dots, underscores, colons or hyphens, starting with a letter or digit.',
  nameTooLong: 'Use at most {{max}} characters.',
  descriptionTooLong: 'Keep it under 256 characters.',
  wholeNumber: 'Enter a whole number.',
  loginFailuresRange: 'Enter a whole number from {{min}} to {{max}}.',
  lockoutMinutesRange: 'Enter from {{min}} to {{max}} minutes.',
  keyRotationDaysRange: 'Enter a whole number from {{min}} to {{max}} days.',
}
