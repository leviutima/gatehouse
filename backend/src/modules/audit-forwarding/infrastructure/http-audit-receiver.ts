import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { MASTER_REALM_NAME } from '../../realms/domain/entities/realm.entity.js';
import { AuditReceiver } from '../application/ports/audit-receiver.js';
import type { ForwardedEvent } from '../domain/forwarded-event.js';
import { REGISTRATION } from '../domain/registration.js';

const TIMEOUT_MS = 10_000;
const EXPIRY_MARGIN_SECONDS = 30;
const SERVICE_NAME = 'gatehouse';
const EVENTS_PATH = '/v1/events';

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const receivedSchema = z.object({
  rejected: z.array(z.object({ index: z.number(), reason: z.string() })),
});

@Injectable()
export class HttpAuditReceiver extends AuditReceiver {
  private readonly logger = new Logger(HttpAuditReceiver.name);
  private token: { value: string; expiresAt: number } | null = null;
  private registered = false;

  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  async send(events: readonly ForwardedEvent[]): Promise<void> {
    if (!this.registered) {
      await this.register();
    }
    let response = await this.call('POST', EVENTS_PATH, { events });
    if (response.status === 409) {
      await this.register();
      response = await this.call('POST', EVENTS_PATH, { events });
    }
    if (!response.ok) {
      throw new Error(
        `The audit events were refused with status ${response.status}`,
      );
    }
    const { rejected } = receivedSchema.parse(await response.json());
    if (rejected.length > 0) {
      const reasons = [...new Set(rejected.map(({ reason }) => reason))];
      this.logger.warn(
        `${rejected.length} audit events were not kept: ${reasons.join(', ')}`,
      );
    }
  }

  private async register(): Promise<void> {
    const response = await this.call(
      'PUT',
      `/v1/services/${SERVICE_NAME}`,
      REGISTRATION,
    );
    if (!response.ok) {
      throw new Error(
        `The registration was refused with status ${response.status}`,
      );
    }
    this.registered = true;
  }

  private async call(
    method: string,
    path: string,
    body: unknown,
  ): Promise<Response> {
    const attempt = async () =>
      fetch(
        `${this.config.get('GATEHOUSE_AUDIT_FORWARD_URL', { infer: true })}${path}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${await this.accessToken()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          redirect: 'error',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
    const response = await attempt();
    if (response.status !== 401) {
      return response;
    }
    this.token = null;
    return attempt();
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) {
      return this.token.value;
    }
    const response = await fetch(
      `http://127.0.0.1:${this.config.get('PORT', { infer: true })}/realms/${MASTER_REALM_NAME}/protocol/openid-connect/token`,
      {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: this.config.get('GATEHOUSE_AUDIT_FORWARD_CLIENT_ID', {
            infer: true,
          }),
          client_secret:
            this.config.get('GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET', {
              infer: true,
            }) ?? '',
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      throw new Error(`Gatehouse gave no token: status ${response.status}`);
    }
    const granted = tokenSchema.parse(await response.json());
    this.token = {
      value: granted.access_token,
      expiresAt:
        Date.now() +
        Math.max(granted.expires_in - EXPIRY_MARGIN_SECONDS, 5) * 1000,
    };
    return this.token.value;
  }
}
