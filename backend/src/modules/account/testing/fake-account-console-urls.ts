import { AccountConsoleUrls } from '../application/account-console-urls.js';

export class FakeAccountConsoleUrls extends AccountConsoleUrls {
  constructor(public consoleUrl: string | null = 'https://console.example') {
    super();
  }

  forRealm(realmName: string): string | null {
    return this.consoleUrl && `${this.consoleUrl}/account/${realmName}`;
  }
}
