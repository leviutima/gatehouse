import { adminHttp } from '@/shared/api'
import { userSessionListSchema } from '../../model/user-session-schema/user-session.schema.ts'
import type { UserSession } from '../../model/user-session-schema/user-session.schema.ts'

function sessionsPath(realm: string, userId: string): string {
  return `/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}/sessions`
}

export async function listUserSessions(realm: string, userId: string): Promise<UserSession[]> {
  const response = await adminHttp.get<unknown>(sessionsPath(realm, userId))
  return userSessionListSchema.parse(response.data)
}

export async function endUserSession(
  realm: string,
  userId: string,
  sessionId: string,
): Promise<void> {
  await adminHttp.delete(`${sessionsPath(realm, userId)}/${encodeURIComponent(sessionId)}`)
}

export async function endAllUserSessions(realm: string, userId: string): Promise<void> {
  await adminHttp.delete(sessionsPath(realm, userId))
}
