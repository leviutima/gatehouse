import { describe, expect, it } from 'vitest'
import { editProfileFormSchema } from './edit-profile-form.ts'

describe('editProfileFormSchema', () => {
  it('trims the name and lets it be empty', () => {
    expect(editProfileFormSchema.parse({ name: ' Ana Souza ' })).toEqual({ name: 'Ana Souza' })
    expect(editProfileFormSchema.parse({ name: '  ' })).toEqual({ name: '' })
  })

  it('refuses a name longer than the API accepts', () => {
    expect(editProfileFormSchema.safeParse({ name: 'x'.repeat(100) }).success).toBe(true)
    expect(editProfileFormSchema.safeParse({ name: 'x'.repeat(101) }).success).toBe(false)
  })
})
