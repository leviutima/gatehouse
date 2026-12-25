import { adminHttp } from '@/shared/api'
import { userSessionListSchema } from '../../model/user-session-schema/user-session.schema.ts'
import type { UserSession } from '../../model/user-session-schema/user-session.schema.ts'

function sessionsPath(realm: string): string {
  return `/realms/${encodeURIComponent(realm)}/account/sessions`
}

export async function listOwnSessions(realm: string): Promise<UserSession[]> {
  const response = await adminHttp.get<unknown>(sessionsPath(realm))
  return userSessionListSchema.parse(response.data)
}

export async function endOwnSession(realm: string, sessionId: string): Promise<void> {
  await adminHttp.delete(`${sessionsPath(realm)}/${encodeURIComponent(sessionId)}`)
}

export async function endOtherSessions(realm: string): Promise<void> {
  await adminHttp.delete(sessionsPath(realm))
}
