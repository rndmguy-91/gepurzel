import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@gepurzel/shared';
import type { AuthenticatedRequest } from './auth-context';

const ROLES = 'roles';

/** Beschränkt einen Endpunkt auf bestimmte Rollen im Haushalt, z. B. `@Roles('OWNER')`. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth || !roles.includes(request.auth.household.role)) {
      throw new ForbiddenException('Dafür fehlt die Berechtigung');
    }
    return true;
  }
}
