import { z } from 'zod';
import type { UserSession } from '../../../sessions/domain/repositories/session.repository.js';

export const sessionIdSchema = z.uuid();

export const sessionResponseSchema = z.object({
  id: z.string(),
  startedAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  amr: z.array(z.string()).meta({
    description:
      'How the user signed in: pwd for the password, otp for an authenticator code.',
  }),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  clients: z.array(z.string()).meta({
    description: 'Client IDs that received tokens through this session.',
  }),
  current: z.boolean().meta({
    description: 'Whether the request was made with a token of this session.',
  }),
});

export const sessionListResponseSchema = z.array(sessionResponseSchema);

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export function toSessionResponse(
  { session, clientIds }: UserSession,
  currentSessionId: string | undefined,
): SessionResponse {
  return {
    id: session.id,
    startedAt: session.authTime.toISOString(),
    lastSeenAt: session.lastSeenAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    amr: [...session.amr],
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    clients: [...clientIds],
    current: session.id === currentSessionId,
  };
}
