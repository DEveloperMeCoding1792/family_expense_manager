import type { Request } from 'express';
import type { FamilyMemberRole } from '../../database/enums/database.enums.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  timezone: string;
  isPlatformAdmin: boolean;
}

export interface ActiveFamilyMembership {
  memberId: string;
  familyGroupId: string;
  userId: string;
  role: FamilyMemberRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  familyMembership?: ActiveFamilyMembership;
}
