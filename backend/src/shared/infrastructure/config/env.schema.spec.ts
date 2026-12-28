import { validateEnv } from './env.schema.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
const GATEHOUSE_KEY_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
const required = { DATABASE_URL, GATEHOUSE_KEY_ENCRYPTION_KEY };

describe('validateEnv', () => {
  it('applies defaults when optional variables are absent', () => {
    expect(validateEnv({ ...required })).toEqual({
      NODE_ENV: 'development',
      PORT: 9000,
      GATEHOUSE_ISSUER: 'http://localhost:9000',
      DATABASE_URL,
      GATEHOUSE_KEY_ENCRYPTION_KEY,
      GATEHOUSE_SHUTDOWN_DRAIN_SECONDS: 0,
      GATEHOUSE_AUDIT_FORWARD_CLIENT_ID: 'gatehouse-events',
    });
  });

  it('reads the proxies to trust as a hop count or as addresses', () => {
    expect(
      validateEnv({ ...required, GATEHOUSE_TRUST_PROXY: '1' })
        .GATEHOUSE_TRUST_PROXY,
    ).toBe(1);
    expect(
      validateEnv({
        ...required,
        GATEHOUSE_TRUST_PROXY: 'loopback, 10.0.0.0/8',
      }).GATEHOUSE_TRUST_PROXY,
    ).toBe('loopback, 10.0.0.0/8');
    expect(
      validateEnv({ ...required, GATEHOUSE_TRUST_PROXY: '' })
        .GATEHOUSE_TRUST_PROXY,
    ).toBe(false);
  });

  it('coerces PORT from string', () => {
    expect(validateEnv({ ...required, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects an invalid PORT', () => {
    expect(() => validateEnv({ ...required, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an issuer that is not an http(s) URL', () => {
    expect(() =>
      validateEnv({ ...required, GATEHOUSE_ISSUER: 'ftp://auth.example.com' }),
    ).toThrow(/GATEHOUSE_ISSUER/);
  });

  it('rejects an issuer with a trailing slash', () => {
    expect(() =>
      validateEnv({
        ...required,
        GATEHOUSE_ISSUER: 'https://auth.example.com/',
      }),
    ).toThrow(/must not end with/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a DATABASE_URL that is not postgres', () => {
    expect(() =>
      validateEnv({
        ...required,
        DATABASE_URL: 'mysql://user:pass@localhost/db',
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it('requires GATEHOUSE_KEY_ENCRYPTION_KEY', () => {
    expect(() => validateEnv({ DATABASE_URL })).toThrow(
      /GATEHOUSE_KEY_ENCRYPTION_KEY/,
    );
  });

  it.each([
    ['16 bytes', Buffer.alloc(16, 7).toString('base64')],
    ['33 bytes', Buffer.alloc(33, 7).toString('base64')],
    ['32 bytes as base64url', Buffer.alloc(32, 251).toString('base64url')],
    ['a plain passphrase', 'my-super-secret-passphrase'],
  ])('rejects an encryption key with %s', (_case, key) => {
    expect(() =>
      validateEnv({ DATABASE_URL, GATEHOUSE_KEY_ENCRYPTION_KEY: key }),
    ).toThrow(/must be 32 bytes encoded as base64/);
  });

  describe('initial admin', () => {
    const admin = {
      GATEHOUSE_ADMIN_USERNAME: 'admin',
      GATEHOUSE_ADMIN_EMAIL: 'admin@example.com',
      GATEHOUSE_ADMIN_PASSWORD: 'a-long-enough-password',
    };

    it('is optional as a whole', () => {
      expect(validateEnv({ ...required })).not.toHaveProperty(
        'GATEHOUSE_ADMIN_PASSWORD',
      );
    });

    it('accepts the three variables together', () => {
      expect(validateEnv({ ...required, ...admin })).toMatchObject(admin);
    });

    it('requires all three once any of them is set', () => {
      expect(() =>
        validateEnv({
          ...required,
          GATEHOUSE_ADMIN_USERNAME: 'admin',
        }),
      ).toThrow(/GATEHOUSE_ADMIN_EMAIL[\s\S]*GATEHOUSE_ADMIN_PASSWORD/);
    });

    it.each(['GATEHOUSE_ADMIN_USERNAME', 'GATEHOUSE_ADMIN_PASSWORD'])(
      'rejects an empty %s',
      (key) => {
        expect(() => validateEnv({ ...required, ...admin, [key]: '' })).toThrow(
          new RegExp(key),
        );
      },
    );

    it('leaves username format and password strength to the realm rules', () => {
      expect(
        validateEnv({
          ...required,
          ...admin,
          GATEHOUSE_ADMIN_USERNAME: 'admin user',
          GATEHOUSE_ADMIN_PASSWORD: 'short',
        }),
      ).toMatchObject({
        GATEHOUSE_ADMIN_USERNAME: 'admin user',
        GATEHOUSE_ADMIN_PASSWORD: 'short',
      });
    });

    it('rejects an invalid email', () => {
      expect(() =>
        validateEnv({
          ...required,
          ...admin,
          GATEHOUSE_ADMIN_EMAIL: 'not-an-email',
        }),
      ).toThrow(/GATEHOUSE_ADMIN_EMAIL/);
    });

    it('trims the username but never the password', () => {
      const env = validateEnv({
        ...required,
        ...admin,
        GATEHOUSE_ADMIN_USERNAME: '  admin  ',
        GATEHOUSE_ADMIN_PASSWORD: '  spaced password  ',
      });

      expect(env.GATEHOUSE_ADMIN_USERNAME).toBe('admin');
      expect(env.GATEHOUSE_ADMIN_PASSWORD).toBe('  spaced password  ');
    });
  });

  describe('audit forwarding', () => {
    const forwarding = {
      GATEHOUSE_AUDIT_FORWARD_URL: 'http://localhost:9200',
      GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET: 'secret',
    };

    it('is optional and needs the address and the secret together', () => {
      expect(validateEnv({ ...required })).not.toHaveProperty(
        'GATEHOUSE_AUDIT_FORWARD_URL',
      );
      expect(validateEnv({ ...required, ...forwarding })).toMatchObject({
        ...forwarding,
        GATEHOUSE_AUDIT_FORWARD_CLIENT_ID: 'gatehouse-events',
      });
      expect(() =>
        validateEnv({
          ...required,
          GATEHOUSE_AUDIT_FORWARD_URL: forwarding.GATEHOUSE_AUDIT_FORWARD_URL,
        }),
      ).toThrow(/GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET/);
    });
  });

  describe('mail', () => {
    const mail = {
      GATEHOUSE_SMTP_URL: 'smtp://user:pass@smtp.example.com:587',
      GATEHOUSE_MAIL_FROM: 'Gatehouse <no-reply@example.com>',
    };

    it('is optional as a whole', () => {
      expect(validateEnv({ ...required })).not.toHaveProperty(
        'GATEHOUSE_SMTP_URL',
      );
    });

    it('accepts both variables together', () => {
      expect(validateEnv({ ...required, ...mail })).toMatchObject(mail);
    });

    it('accepts an smtps URL', () => {
      expect(
        validateEnv({
          ...required,
          ...mail,
          GATEHOUSE_SMTP_URL: 'smtps://smtp.example.com:465',
        }).GATEHOUSE_SMTP_URL,
      ).toBe('smtps://smtp.example.com:465');
    });

    it('requires the sender once the server is set, and the other way round', () => {
      expect(() =>
        validateEnv({
          ...required,
          GATEHOUSE_SMTP_URL: mail.GATEHOUSE_SMTP_URL,
        }),
      ).toThrow(/GATEHOUSE_MAIL_FROM/);
      expect(() =>
        validateEnv({
          ...required,
          GATEHOUSE_MAIL_FROM: mail.GATEHOUSE_MAIL_FROM,
        }),
      ).toThrow(/GATEHOUSE_SMTP_URL/);
    });

    it('rejects a server URL that is not smtp', () => {
      expect(() =>
        validateEnv({
          ...required,
          ...mail,
          GATEHOUSE_SMTP_URL: 'https://smtp.example.com',
        }),
      ).toThrow(/GATEHOUSE_SMTP_URL/);
    });
  });
});
