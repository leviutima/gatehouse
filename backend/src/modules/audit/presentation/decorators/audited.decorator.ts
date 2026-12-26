import { applyDecorators, SetMetadata, UseInterceptors } from '@nestjs/common';
import type { AuditEventType } from '../../domain/audit-event-type.js';
import { AuditInterceptor } from '../interceptors/audit.interceptor.js';
import { AUDITED_KEY } from './audited.key.js';

export const Audited = (type: AuditEventType) =>
  applyDecorators(
    SetMetadata(AUDITED_KEY, type),
    UseInterceptors(AuditInterceptor),
  );
