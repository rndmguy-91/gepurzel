import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '@gepurzel/shared';

export interface AuthContext {
  sessionId: string;
  user: { id: string; email: string; displayName: string };
  household: { id: string; name: string; role: Role };
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}

/** Liefert die angemeldete Person samt Haushalt: `@CurrentAuth() auth: AuthContext` */
export const CurrentAuth = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  return request.auth;
});
