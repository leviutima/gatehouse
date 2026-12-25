import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listAuditEvents } from '../audit-event-api/audit-event-api.ts'
import type { AuditEventPage } from '../audit-event-api/audit-event-api.ts'

export function useAuditEventsQuery(realm: string, page: AuditEventPage) {
  return useQuery({
    queryKey: ['realms', realm, 'audit', page],
    queryFn: () => listAuditEvents(realm, page),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  })
}
