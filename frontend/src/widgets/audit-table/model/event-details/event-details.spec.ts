import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import type { AuditEvent } from '@/entities/audit-event'
import { eventDetails, eventLabel } from './event-details.ts'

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
