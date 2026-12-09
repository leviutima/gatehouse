import { AxiosError } from 'axios'
import type { AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { testI18n } from '@/shared/config/i18n/testing/test-i18n.ts'
import { apiErrorCode, apiErrorMessage, apiErrorText } from './api-error.ts'

function httpError(data: unknown): AxiosError {
  const error = new AxiosError('HTTP 409')
  error.response = { status: 409, data } as AxiosResponse
  return error
}

describe('admin API errors', () => {
  it('reads the code and the message of an admin API answer', () => {
    const error = httpError({
      statusCode: 422,
      error: 'weak_password',
      message: 'Password must be between 8 and 256 characters long',
    })

    expect(apiErrorCode(error)).toBe('weak_password')
    expect(apiErrorMessage(error)).toBe(
      'Password must be between 8 and 256 characters long',
    )
  })

  it.each([
    ['an answer without a code', httpError({ message: 'oops' })],
    ['an answer without a body', httpError(undefined)],
    ['an error that is not from HTTP', new Error('network')],
  ])('gives nothing for %s', (_name, error) => {
    expect(apiErrorCode(error)).toBeUndefined()
    expect(apiErrorMessage(error)).toBeUndefined()
  })
})

describe('apiErrorText', () => {
  const en = testI18n('en')
  const ptBR = testI18n('pt-BR')

  it('translates a code the console knows', () => {
    const error = httpError({ error: 'user_already_exists', message: 'User already exists' })

    expect(apiErrorText(error, en.t, 'fallback')).toBe(
      'This realm already has a user with this username or email.',
    )
    expect(apiErrorText(error, ptBR.t, 'fallback')).toBe(
      'Este realm já tem um usuário com este nome de usuário ou e-mail.',
    )
  })

  it('keeps the password lengths of the realm policy', () => {
    const error = httpError({
      error: 'weak_password',
      message: 'Password must be between 12 and 256 characters long',
    })

    expect(apiErrorText(error, ptBR.t, 'fallback')).toBe(
      'A senha não atende à política do realm: ela precisa ter de 12 a 256 caracteres.',
    )
  })

  it('shows the server message of a weak password it cannot read', () => {
    const error = httpError({ error: 'weak_password', message: 'Password is too weak' })

    expect(apiErrorText(error, en.t, 'fallback')).toBe('Password is too weak')
  })

  it('shows the server message of an unknown code', () => {
    const error = httpError({
      error: 'invalid_realm_configuration',
      message: 'Session idle timeout cannot exceed the session max lifespan',
    })

    expect(apiErrorText(error, en.t, 'fallback')).toBe(
      'Session idle timeout cannot exceed the session max lifespan',
    )
  })

  it.each([
    ['an answer without a body', httpError(undefined)],
    ['an error that is not from HTTP', new Error('network')],
  ])('uses the fallback for %s', (_name, error) => {
    expect(apiErrorText(error, en.t, 'The user could not be created.')).toBe(
      'The user could not be created.',
    )
  })
})
