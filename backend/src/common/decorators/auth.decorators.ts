import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { FamilyMemberRole } from '../../database/enums/database.enums.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../interfaces/authenticated-request.interface.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const FAMILY_ROLES_KEY = 'familyRoles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const FamilyRoles = (...roles: FamilyMemberRole[]) => SetMetadata(FAMILY_ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new Error('CurrentUser decorator used without authenticated user on request');
    }
    return request.user;
  },
);

export const CurrentFamilyMember = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveFamilyMembership => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.familyMembership) {
      throw new Error('CurrentFamilyMember decorator used without FamilyMemberGuard');
    }
    return request.familyMembership;
  },
);
