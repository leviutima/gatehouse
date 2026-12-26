import { z } from 'zod';
import { ClientType } from '../../../clients/domain/client-type.js';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../../clients/domain/grant-type.js';

export const createClientSchema = z.object({
  clientId: z.string().meta({ example: 'billing' }),
  name: z.string().meta({ example: 'Billing service' }),
  type: z.enum(ClientType),
  redirectUris: z.array(z.string()).default([]),
  postLogoutRedirectUris: z.array(z.string()).default([]),
  webOrigins: z.array(z.string()).default([]).meta({
    description:
      'Browser origins allowed to call the token, userinfo and admin endpoints (CORS)',
  }),
  grantTypes: z.array(z.enum(GrantType)),
  requireDpop: z.boolean().default(false).meta({
    description:
      'Refuse tokens to this client unless it proves possession of a key with DPoP (RFC 9449)',
  }),
  nativeLogin: z.boolean().default(false).meta({
    description:
      'Let this client collect the password in its own screen and use the authorization challenge endpoint. Only for apps you own',
  }),
});

export type CreateClientRequest = z.infer<typeof createClientSchema>;

export const updateClientSchema = z
  .strictObject({
    name: z.string(),
    redirectUris: z.array(z.string()),
    postLogoutRedirectUris: z.array(z.string()),
    webOrigins: z.array(z.string()),
    grantTypes: z.array(z.enum(GrantType)),
    enabled: z.boolean(),
    requireDpop: z.boolean(),
    nativeLogin: z.boolean(),
  })
  .partial()
  .meta({
    description: 'The client id and the type cannot change after creation.',
  });

export type UpdateClientRequest = z.infer<typeof updateClientSchema>;

export const clientResponseSchema = z.object({
  id: z.uuid(),
  clientId: z.string(),
  name: z.string(),
  type: z.enum(ClientType),
  redirectUris: z.array(z.string()),
  postLogoutRedirectUris: z.array(z.string()),
  webOrigins: z.array(z.string()),
  grantTypes: z.array(z.enum(GrantType)),
  enabled: z.boolean(),
  requireDpop: z.boolean(),
  nativeLogin: z.boolean(),
  notBefore: z.iso.datetime().nullable().meta({
    description:
      'Tokens issued to the client before this instant are revoked. Null until a revocation or a secret rotation',
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type ClientResponse = z.infer<typeof clientResponseSchema>;

export const createdClientResponseSchema = clientResponseSchema.extend({
  secret: z.string().nullable().meta({
    description:
      'Shown only once. Null for public clients, which have no secret.',
  }),
});

export type CreatedClientResponse = z.infer<typeof createdClientResponseSchema>;

export const clientSecretResponseSchema = z.object({
  secret: z.string().meta({ description: 'Shown only once.' }),
});

export type ClientSecretResponse = z.infer<typeof clientSecretResponseSchema>;

export function toClientResponse(client: Client): ClientResponse {
  return {
    id: client.id,
    clientId: client.clientId,
    name: client.name,
    type: client.type,
    redirectUris: [...client.redirectUris],
    postLogoutRedirectUris: [...client.postLogoutRedirectUris],
    webOrigins: [...client.webOrigins],
    grantTypes: [...client.grantTypes],
    enabled: client.enabled,
    requireDpop: client.requireDpop,
    nativeLogin: client.nativeLogin,
    notBefore: client.notBefore?.toISOString() ?? null,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
  };
}
