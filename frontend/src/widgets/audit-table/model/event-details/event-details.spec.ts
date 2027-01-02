import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import type { AuditEvent } from '@/entities/audit-event'
import { eventDetails, eventLabel, roleChangeOf } from './event-details.ts'

const t = ((key: string, values?: Record<string, string>) =>
  values ? `${key}:${Object.values(values).join('/')}` : key) as unknown as TFunction

const event: AuditEvent = {
  id: 'e1',
  type: 'sign_in',
  category: 'access',
  actor: null,
  user: null,
  subject: null,
  clientId: null,
  details: [],
  ipAddress: null,
  userAgent: null,
  createdAt: '2026-12-25T12:00:00.000Z',
}

describe('eventLabel', () => {
  it('names the event', () => {
    expect(eventLabel('sign_in', t)).toBe('audit.events.sign_in')
  })

  it('shows the raw type when it does not know it', () => {
    expect(eventLabel('something_new', t)).toBe('something_new')
  })
})

describe('roleChangeOf', () => {
  const user = { id: 'u1', name: 'diego.rocha' }

  it.each(['user_role_assigned', 'user_role_removed'])('knows %s', (type) => {
    expect(roleChangeOf({ ...event, type, subject: 'support', user })).toBe(type)
  })

  it('leaves the other events out', () => {
    expect(roleChangeOf({ ...event, type: 'role_created', subject: 'support', user })).toBe(
      undefined,
    )
  })

  it('needs both the role and the user', () => {
    const type = 'user_role_assigned'
    expect(roleChangeOf({ ...event, type, subject: 'support' })).toBe(undefined)
    expect(roleChangeOf({ ...event, type, user })).toBe(undefined)
  })
})

describe('eventDetails', () => {
  it('lists what it knows, the rest as it came, and the client', () => {
    expect(eventDetails({ ...event, details: ['pwd', 'new_field'], clientId: 'web' }, t)).toBe(
      'audit.details.pwd, new_field · audit.viaClient:web',
    )
  })

  it('is empty when there is nothing to add', () => {
    expect(eventDetails(event, t)).toBe('')
  })
})
