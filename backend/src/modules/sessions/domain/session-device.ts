export interface SessionDevice {
  ipAddress: string | null;
  userAgent: string | null;
}

export const UNKNOWN_DEVICE: SessionDevice = {
  ipAddress: null,
  userAgent: null,
};

const MAX_USER_AGENT_LENGTH = 512;

export function sessionDevice(
  ipAddress: string | undefined,
  userAgent: string | undefined,
): SessionDevice {
  return {
    ipAddress: ipAddress?.replace(/^::ffff:/, '') || null,
    userAgent: userAgent?.slice(0, MAX_USER_AGENT_LENGTH) || null,
  };
}
