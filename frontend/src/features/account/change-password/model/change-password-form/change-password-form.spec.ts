import { describe, expect, it } from 'vitest'
import { changePasswordFormSchema, serverErrorField } from './change-password-form.ts'

describe('changePasswordFormSchema', () => {
  const values = { currentPassword: 'old', newPassword: 'new', repeatedPassword: 'new' }

  it('accepts a new password typed twice', () => {
    expect(changePasswordFormSchema.safeParse(values).success).toBe(true)
  })

  it('points at the repetition when it differs', () => {
    const result = changePasswordFormSchema.safeParse({ ...values, repeatedPassword: 'other' })

    expect(result.error?.issues.map((issue) => issue.path)).toEqual([['repeatedPassword']])
  })

  it('asks for the current password', () => {
    const result = changePasswordFormSchema.safeParse({ ...values, currentPassword: '' })

    expect(result.error?.issues.map((issue) => issue.path)).toEqual([['currentPassword']])
  })
})

describe('serverErrorField', () => {
  it.each([
    ['wrong_password', 'currentPassword'],
    ['weak_password', 'newPassword'],
    ['account_locked', 'root'],
    [undefined, 'root'],
  ])('shows %s at %s', (code, field) => {
    expect(serverErrorField(code)).toBe(field)
  })
})
