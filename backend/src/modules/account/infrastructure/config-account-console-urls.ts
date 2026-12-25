import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { AccountConsoleUrls } from '../application/account-console-urls.js';

@Injectable()
export class ConfigAccountConsoleUrls extends AccountConsoleUrls {
  private readonly consoleUrl: string | undefined;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.consoleUrl = config
      .get('GATEHOUSE_ADMIN_CONSOLE_URL', { infer: true })
      ?.replace(/\/+$/, '');
  }

  forRealm(realmName: string): string | null {
    return this.consoleUrl
      ? `${this.consoleUrl}/account/${encodeURIComponent(realmName)}`
      : null;
  }
}
