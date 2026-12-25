import { describe, expect, it } from 'vitest'
import { changeEmailFormSchema, serverErrorField } from './change-email-form.ts'

describe('changeEmailFormSchema', () => {
  it('ignores spaces around the address', () => {
    expect(
      changeEmailFormSchema.parse({ newEmail: ' ana@shop.example ', currentPassword: 'old' }),
    ).toEqual({ newEmail: 'ana@shop.example', currentPassword: 'old' })
  })

  it('asks for a valid address and the password', () => {
    const result = changeEmailFormSchema.safeParse({ newEmail: 'ana', currentPassword: '' })

    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      ['newEmail'],
      ['currentPassword'],
    ])
  })
})

describe('serverErrorField', () => {
  it.each([
    ['email_unchanged', 'newEmail'],
    ['wrong_password', 'currentPassword'],
    ['email_link_too_soon', 'root'],
    [undefined, 'root'],
  ])('shows %s at %s', (code, field) => {
    expect(serverErrorField(code)).toBe(field)
  })
})
