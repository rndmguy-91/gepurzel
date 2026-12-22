import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { HouseholdRef, Role } from '@gepurzel/shared';

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    displayName: string;
    emoji: string | null;
    accentColor: string | null;
  };
  /** gerade gewählter Haushalt der Sitzung: alle Daten beziehen sich auf ihn */
  household: { id: string; name: string; role: Role };
  /** alle Haushalte der Person */
  households: HouseholdRef[];
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}

/** Liefert die angemeldete Person samt Haushalt: `@CurrentAuth() auth: AuthContext` */
export const CurrentAuth = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  return request.auth;
});
