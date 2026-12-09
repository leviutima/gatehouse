import { sessionDevice } from './session-device.js';

describe('sessionDevice', () => {
  it('keeps the address and the browser of the request', () => {
    expect(sessionDevice('203.0.113.7', 'Mozilla/5.0')).toEqual({
      ipAddress: '203.0.113.7',
      userAgent: 'Mozilla/5.0',
    });
  });

  it('shows an IPv4 address mapped to IPv6 as plain IPv4', () => {
    expect(sessionDevice('::ffff:10.0.0.2', undefined).ipAddress).toBe(
      '10.0.0.2',
    );
  });

  it('stores nothing for what the request did not send', () => {
    expect(sessionDevice(undefined, '')).toEqual({
      ipAddress: null,
      userAgent: null,
    });
  });

  it('cuts an oversized user agent', () => {
    expect(sessionDevice('::1', 'x'.repeat(2000)).userAgent).toHaveLength(512);
  });
});
