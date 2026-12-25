import { ConfigService } from '@nestjs/config';
import { MailNotConfiguredError } from '../../../../shared/application/mail/mail-not-configured.error.js';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { InMemoryMailSender } from '../../../../shared/testing/in-memory-mail-sender.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { InMemoryEmailVerificationTokenRepository } from '../../../email-verification/testing/in-memory-email-verification-token.repository.js';
import { SendEmailVerificationUseCase } from '../../../oidc/application/use-cases/send-email-verification.use-case.js';
import { ConfigRealmIssuer } from '../../../oidc/infrastructure/config-realm-issuer.js';
import { FakeEmailVerificationMailer } from '../../../oidc/testing/fake-email-verification-mailer.js';
import { EmailLinkTooSoonError } from '../../domain/errors/email-link-too-soon.error.js';
import { EmailUnchangedError } from '../../domain/errors/email-unchanged.error.js';
import { WrongPasswordError } from '../../domain/errors/wrong-password.error.js';
import {
  AccountSetup,
  accountSetup,
  CURRENT_PASSWORD,
} from '../../testing/account-setup.js';
import { FakeAccountConsoleUrls } from '../../testing/fake-account-console-urls.js';
import { RequestEmailChangeUseCase } from './request-email-change.use-case.js';

describe('RequestEmailChangeUseCase', () => {
  let setup: AccountSetup;
  let tokens: InMemoryEmailVerificationTokenRepository;
  let mailer: FakeEmailVerificationMailer;
  let mail: InMemoryMailSender;
  let useCase: RequestEmailChangeUseCase;

  beforeEach(async () => {
    setup = await accountSetup();
    tokens = new InMemoryEmailVerificationTokenRepository();
    mailer = new FakeEmailVerificationMailer();
    mail = new InMemoryMailSender();
    useCase = new RequestEmailChangeUseCase(
      setup.finder,
      setup.currentPassword,
      new SendEmailVerificationUseCase(
        tokens,
        mailer,
        new ConfigRealmIssuer(
          new ConfigService<Env, true>({
            GATEHOUSE_ISSUER: 'https://auth.example.com',
          }),
        ),
        new SequentialSecretGenerator('token'),
        new FakeSecretHasher(),
        setup.clock,
      ),
      new FakeAccountConsoleUrls(),
      mail,
    );
  });

  const request = (
    newEmail = 'new@shop.example',
    currentPassword = CURRENT_PASSWORD,
  ) =>
    useCase.execute(setup.holder, { currentPassword, newEmail, locale: 'en' });

  it('sends the link to the new address and changes nothing yet', async () => {
    await request();

    expect(mailer.sent).toEqual([
      expect.objectContaining({
        to: 'new@shop.example',
        requestedByUser: true,
      }),
    ]);
    expect(tokens.tokens[0]).toMatchObject({
      email: 'new@shop.example',
      replacesEmail: 'ana@shop.example',
      returnTo: 'https://console.example/account/shop',
    });
    expect((await setup.ana()).email).toBe('ana@shop.example');
  });

  it('answers the same when another user has the address', async () => {
    await setup.addUser('bia');

    await expect(request('bia@shop.example')).resolves.toBeUndefined();
  });

  it('asks for the current password', async () => {
    await expect(request(undefined, 'wrong')).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
    expect(mailer.sent).toEqual([]);
  });

  it('refuses the verified email the account already has', async () => {
    await expect(request('ANA@shop.example')).rejects.toBeInstanceOf(
      EmailUnchangedError,
    );
  });

  it('verifies the current email when it is not verified yet', async () => {
    await setup.users.update(setup.holder.userId, { emailVerified: false });

    await request('ANA@shop.example');

    expect(tokens.tokens[0]).toMatchObject({
      email: 'ana@shop.example',
      replacesEmail: null,
    });
  });

  it('sends one link per minute', async () => {
    await request();

    await expect(request('other@shop.example')).rejects.toBeInstanceOf(
      EmailLinkTooSoonError,
    );
    expect(mailer.sent).toHaveLength(1);
  });

  it('needs an SMTP server', async () => {
    mail.enabled = false;

    await expect(request()).rejects.toBeInstanceOf(MailNotConfiguredError);
  });
});
