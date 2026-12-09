import { describe, expect, it } from 'vitest'
import { isLanguage, matchLanguage, resolveLanguage } from './languages.ts'

describe('matchLanguage', () => {
  it.each([
    ['pt-BR', 'pt-BR'],
    ['pt-br', 'pt-BR'],
    ['pt', 'pt-BR'],
    ['pt-PT', 'pt-BR'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['en_GB', 'en'],
  ])('maps %s to %s', (tag, language) => {
    expect(matchLanguage(tag)).toBe(language)
  })

  it.each(['fr-FR', 'de', '', '   ', null, undefined])('finds nothing for %j', (tag) => {
    expect(matchLanguage(tag)).toBeUndefined()
  })
})

describe('resolveLanguage', () => {
  it('prefers the language the user chose before', () => {
    expect(resolveLanguage('en', ['pt-BR'])).toBe('en')
  })

  it('ignores a saved value that is not a supported language', () => {
    expect(resolveLanguage('fr', ['en-US'])).toBe('en')
  })

  it('takes the first browser language it supports', () => {
    expect(resolveLanguage(null, ['fr-FR', 'en-GB', 'pt-BR'])).toBe('en')
  })

  it('falls back to Brazilian Portuguese', () => {
    expect(resolveLanguage(null, ['ja', 'de-DE'])).toBe('pt-BR')
    expect(resolveLanguage(undefined, [])).toBe('pt-BR')
  })
})

describe('isLanguage', () => {
  it('accepts only the exact supported tags', () => {
    expect(isLanguage('pt-BR')).toBe(true)
    expect(isLanguage('pt')).toBe(false)
    expect(isLanguage(42)).toBe(false)
  })
})
