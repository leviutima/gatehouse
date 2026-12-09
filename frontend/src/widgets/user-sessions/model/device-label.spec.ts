import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import { deviceLabel } from './device-label.ts'

const t = ((key: string, values?: Record<string, string>) =>
  values ? `${key}:${values.browser}/${values.os}` : key) as unknown as TFunction

describe('deviceLabel', () => {
  it('names the browser and the system', () => {
    expect(deviceLabel({ browser: 'Chrome', os: 'Windows', mobile: false }, t)).toBe(
      'users.sessions.device:Chrome/Windows',
    )
  })

  it('names what it knows when one part is missing', () => {
    expect(deviceLabel({ browser: null, os: 'Android', mobile: true }, t)).toBe('Android')
    expect(deviceLabel({ browser: 'Firefox', os: null, mobile: false }, t)).toBe('Firefox')
  })

  it('says the device is unknown when nothing is', () => {
    expect(deviceLabel({ browser: null, os: null, mobile: false }, t)).toBe(
      'users.sessions.unknownDevice',
    )
  })
})
