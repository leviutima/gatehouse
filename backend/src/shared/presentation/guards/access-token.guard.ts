import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import {
  TokenScheme,
  TokenVerifier,
} from '../../application/auth/token-verifier.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import type { AuthenticatedRequest } from '../http/authenticated-request.js';

const DPOP_ALGORITHMS = 'algs="ES256"';
const CHALLENGES = `Bearer, DPoP ${DPOP_ALGORITHMS}`;

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenVerifier: TokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();

    const credentials = parseAuthorization(request.headers.authorization);
    if (!credentials) {
      response.setHeader('WWW-Authenticate', CHALLENGES);
      throw unauthorized('Missing access token');
    }

    const dpopProof = request.headers.dpop;
    const result = await this.tokenVerifier.verify({
      ...credentials,
      dpopProof: typeof dpopProof === 'string' ? dpopProof : undefined,
      method: request.method,
      path: request.originalUrl,
    });
    if (result.dpopNonce !== undefined) {
      response.setHeader('DPoP-Nonce', result.dpopNonce);
    }
    if (!result.valid) {
      response.setHeader(
        'WWW-Authenticate',
        challenge(credentials.scheme, result.error),
      );
      throw unauthorized(result.description);
    }

    request.principal = result.principal;
    return true;
  }
}

function parseAuthorization(
  header: string | undefined,
): { scheme: TokenScheme; token: string } | null {
  const [scheme, token, ...rest] = header?.split(' ') ?? [];
  if (!token || rest.length > 0) {
    return null;
  }
  switch (scheme?.toLowerCase()) {
    case 'bearer':
      return { scheme: 'Bearer', token };
    case 'dpop':
      return { scheme: 'DPoP', token };
    default:
      return null;
  }
}

function challenge(scheme: TokenScheme, error: string): string {
  return scheme === 'DPoP'
    ? `DPoP error="${error}", ${DPOP_ALGORITHMS}`
    : `Bearer error="${error}"`;
}

function unauthorized(message: string): UnauthorizedException {
  return new UnauthorizedException({
    statusCode: 401,
    error: 'unauthorized',
    message,
  });
}
