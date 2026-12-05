import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Principal } from '../../application/auth/principal.js';
import {
  PresentedToken,
  TokenVerification,
  TokenVerifier,
} from '../../application/auth/token-verifier.js';
import { Public } from '../decorators/public.decorator.js';
import type { AuthenticatedRequest } from '../http/authenticated-request.js';
import { AccessTokenGuard } from './access-token.guard.js';

class SampleController {
  @Public()
  open(this: void) {}

  closed(this: void) {}
}

@Public()
class PublicController {
  anything(this: void) {}
}

const principal: Principal = {
  subject: 'user-1',
  realm: 'master',
  clientId: 'admin-console',
  scopes: ['openid'],
};

class FakeTokenVerifier extends TokenVerifier {
  readonly presented: PresentedToken[] = [];

  verify(presented: PresentedToken): Promise<TokenVerification> {
    this.presented.push(presented);
    if (presented.token === 'stale-proof') {
      return Promise.resolve({
        valid: false,
        error: 'use_dpop_nonce',
        description: 'Use a nonce',
        dpopNonce: 'nonce-2',
      });
    }
    return Promise.resolve(
      presented.token === 'valid-token'
        ? { valid: true, principal }
        : {
            valid: false,
            error: 'invalid_token',
            description: 'Invalid or expired token',
          },
    );
  }
}

function createContext(
  handler: () => void,
  controller: new () => unknown,
  authorization?: string,
  dpop?: string,
) {
  const request = {
    headers: { authorization, dpop },
    method: 'GET',
    originalUrl: '/admin/realms?first=0',
  } as unknown as AuthenticatedRequest;
  const response = { setHeader: vi.fn() };
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { context, request, response };
}

describe('AccessTokenGuard', () => {
  let verifier: FakeTokenVerifier;
  let guard: AccessTokenGuard;

  beforeEach(() => {
    verifier = new FakeTokenVerifier();
    guard = new AccessTokenGuard(new Reflector(), verifier);
  });
  const closed = SampleController.prototype.closed;

  it('lets a @Public() handler through without a token', async () => {
    const { context } = createContext(
      SampleController.prototype.open,
      SampleController,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('lets every handler of a @Public() controller through', async () => {
    const { context } = createContext(
      PublicController.prototype.anything,
      PublicController,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects a protected route without a token', async () => {
    const { context, response } = createContext(closed, SampleController);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      'Bearer, DPoP algs="ES256"',
    );
  });

  it.each(['Basic dXNlcjpwYXNz', 'Bearer', 'Bearer a b', 'DPoP'])(
    'rejects a malformed authorization header: %s',
    async (header) => {
      const { context } = createContext(closed, SampleController, header);

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );

  it('rejects a token the verifier does not accept', async () => {
    const { context, response } = createContext(
      closed,
      SampleController,
      'Bearer forged-token',
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      'Bearer error="invalid_token"',
    );
  });

  it('attaches the principal to the request for a valid token', async () => {
    const { context, request } = createContext(
      closed,
      SampleController,
      'bearer valid-token',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.principal).toEqual(principal);
  });

  it('hands a DPoP token, its proof and the request to the verifier', async () => {
    const { context, request } = createContext(
      closed,
      SampleController,
      'DPoP valid-token',
      'proof-jwt',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifier.presented).toEqual([
      {
        scheme: 'DPoP',
        token: 'valid-token',
        dpopProof: 'proof-jwt',
        method: 'GET',
        path: '/admin/realms?first=0',
      },
    ]);
    expect(request.principal).toEqual(principal);
  });

  it('answers a DPoP failure with a DPoP challenge and a fresh nonce', async () => {
    const { context, response } = createContext(
      closed,
      SampleController,
      'DPoP stale-proof',
      'proof-jwt',
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(response.setHeader).toHaveBeenCalledWith('DPoP-Nonce', 'nonce-2');
    expect(response.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      'DPoP error="use_dpop_nonce", algs="ES256"',
    );
  });
});
