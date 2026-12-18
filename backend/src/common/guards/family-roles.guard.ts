import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { FAMILY_ROLES_KEY } from '../decorators/auth.decorators.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface.js';

@Injectable()
export class FamilyRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<FamilyMemberRole[]>(FAMILY_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const membership = request.familyMembership;

    if (!membership || !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient family permissions for this action');
    }

    return true;
  }
}
