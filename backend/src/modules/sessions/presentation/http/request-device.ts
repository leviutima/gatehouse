import type { Request } from 'express';
import {
  sessionDevice,
  type SessionDevice,
} from '../../domain/session-device.js';

export function requestDevice(request: Request): SessionDevice {
  return sessionDevice(request.ip, request.get('user-agent'));
}
