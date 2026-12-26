import { describe, expect, it } from 'vitest'
import { initials } from './initials.ts'

describe('initials', () => {
  it.each([
    ['Ana Souza', 'AS'],
    ['  ana maria de souza ', 'AS'],
    ['admin', 'A'],
    ['érica', 'É'],
    ['😀 Lima', '😀L'],
    ['', ''],
  ])('shortens "%s" to "%s"', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})
