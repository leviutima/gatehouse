import { describe, expect, it } from 'vitest'
import { isTourSeen, markTourSeen } from './tour-seen.ts'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

describe('tour seen', () => {
  it('remembers that the tour was closed', () => {
    const storage = memoryStorage()
    expect(isTourSeen(() => storage)).toBe(false)

    markTourSeen(() => storage)

    expect(isTourSeen(() => storage)).toBe(true)
  })

  it('does not open by itself on every visit when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('denied')
    }

    expect(() => markTourSeen(blocked)).not.toThrow()
    expect(isTourSeen(blocked)).toBe(true)
  })
})
