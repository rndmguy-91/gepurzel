import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth-context';
import { AuthService } from './auth.service';
import { IS_PUBLIC } from './public.decorator';
import { SESSION_COOKIE } from './session-token';

/** Globaler Guard: Jeder Endpunkt braucht eine gültige Sitzung, außer er ist mit @Public() markiert. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token.length > 0) {
      request.auth = (await this.auth.resolveSession(token)) ?? undefined;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    if (!request.auth) throw new UnauthorizedException('Bitte anmelden');
    return true;
  }
}
