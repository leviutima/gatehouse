import { adminHttp } from '@/shared/api'
import {
  signingKeyListSchema,
  signingKeySchema,
} from '../../model/signing-key-schema/signing-key.schema.ts'
import type { SigningKey } from '../../model/signing-key-schema/signing-key.schema.ts'

function keysPath(realm: string): string {
  return `/admin/realms/${encodeURIComponent(realm)}/keys`
}

export async function listSigningKeys(realm: string): Promise<SigningKey[]> {
  const response = await adminHttp.get<unknown>(keysPath(realm))
  return signingKeyListSchema.parse(response.data)
}

export async function rotateSigningKey(realm: string): Promise<SigningKey> {
  const response = await adminHttp.post<unknown>(`${keysPath(realm)}/rotate`)
  return signingKeySchema.parse(response.data)
}

export async function revokeSigningKey(realm: string, kid: string): Promise<void> {
  await adminHttp.delete(`${keysPath(realm)}/${encodeURIComponent(kid)}`)
}
