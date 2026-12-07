import { describe, expect, it } from 'vitest'
import { testI18n } from '../testing/test-i18n.ts'
import { translateMessage, validationKey } from './messages.ts'

const en = testI18n('en')
const ptBR = testI18n('pt-BR')

describe('validation messages', () => {
  it('translates a validation key in the active language', () => {
    expect(translateMessage(en.t, validationKey('enterName'))).toBe('Enter a name.')
    expect(translateMessage(ptBR.t, validationKey('enterName'))).toBe('Informe um nome.')
  })

  it('fills in the values a message needs', () => {
    expect(
      translateMessage(ptBR.t, validationKey('loginFailuresRange'), { min: 1, max: 100 }),
    ).toBe('Informe um número inteiro de 1 a 100.')
  })

  it('shows a message from the server as it came', () => {
    expect(translateMessage(en.t, 'Password must be between 8 and 256 characters long')).toBe(
      'Password must be between 8 and 256 characters long',
    )
  })

  it('shows an unknown validation key as it came', () => {
    expect(translateMessage(en.t, 'validation.nope')).toBe('validation.nope')
  })

  it.each(['', undefined])('gives nothing for %j', (message) => {
    expect(translateMessage(en.t, message)).toBeUndefined()
  })
})
