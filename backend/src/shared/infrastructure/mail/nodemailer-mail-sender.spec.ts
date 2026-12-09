import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { NodemailerMailSender } from './nodemailer-mail-sender.js';

const { createTransport, sendMail } = vi.hoisted(() => {
  const sendMail = vi.fn().mockResolvedValue({});
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});

vi.mock('nodemailer', () => ({ createTransport }));

function configWith(env: Partial<Env>): ConfigService<Env, true> {
  return {
    get: (key: keyof Env) => env[key],
  } as unknown as ConfigService<Env, true>;
}

const message = {
  to: 'alice@example.com',
  subject: 'Hello',
  text: 'Hello Alice',
  html: '<p>Hello Alice</p>',
};

describe('NodemailerMailSender', () => {
  beforeEach(() => {
    createTransport.mockClear();
    sendMail.mockClear();
  });

  it('is disabled and refuses to send when SMTP is not configured', async () => {
    const sender = new NodemailerMailSender(configWith({}));

    expect(sender.enabled).toBe(false);
    expect(createTransport).not.toHaveBeenCalled();
    await expect(sender.send(message)).rejects.toThrow(/not configured/);
  });

  it('sends through the configured server with the configured sender', async () => {
    const sender = new NodemailerMailSender(
      configWith({
        GATEHOUSE_SMTP_URL: 'smtp://user:pass@smtp.example.com:587',
        GATEHOUSE_MAIL_FROM: 'Gatehouse <no-reply@example.com>',
      }),
    );

    await sender.send(message);

    expect(sender.enabled).toBe(true);
    expect(createTransport).toHaveBeenCalledWith(
      'smtp://user:pass@smtp.example.com:587',
      { from: 'Gatehouse <no-reply@example.com>' },
    );
    expect(sendMail).toHaveBeenCalledWith(message);
  });

  it('passes on a failure of the server', async () => {
    sendMail.mockRejectedValueOnce(new Error('connection refused'));
    const sender = new NodemailerMailSender(
      configWith({
        GATEHOUSE_SMTP_URL: 'smtp://smtp.example.com',
        GATEHOUSE_MAIL_FROM: 'no-reply@example.com',
      }),
    );

    await expect(sender.send(message)).rejects.toThrow('connection refused');
  });
});
