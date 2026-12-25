import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { ConfigAccountConsoleUrls } from './config-account-console-urls.js';

describe('ConfigAccountConsoleUrls', () => {
  const urls = (consoleUrl?: string) =>
    new ConfigAccountConsoleUrls(
      new ConfigService<Env, true>({ GATEHOUSE_ADMIN_CONSOLE_URL: consoleUrl }),
    );

  it('gives each realm its own address in the console', () => {
    expect(urls('https://console.example/').forRealm('shop')).toBe(
      'https://console.example/account/shop',
    );
    expect(urls('https://console.example').forRealm('a b')).toBe(
      'https://console.example/account/a%20b',
    );
  });

  it('has no address without a console', () => {
    expect(urls().forRealm('shop')).toBeNull();
  });
});
