import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import type { Repository } from 'typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { FamilyMemberStatus } from '../../database/enums/database.enums.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface.js';

/**
 * Enforces that the authenticated user is an ACTIVE member of `:familyId`.
 */
@Injectable()
export class FamilyMemberGuard implements CanActivate {
  constructor(
    @Optional()
    @InjectRepository(FamilyMemberEntity)
    private readonly familyMemberRepo?: Repository<FamilyMemberEntity>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authenticated user is required');
    }

    const familyIdParam = request.params?.familyId;
    const familyId = Array.isArray(familyIdParam) ? familyIdParam[0] : familyIdParam;
    if (!familyId || !isUUID(familyId)) {
      throw new BadRequestException('Valid familyId parameter is required');
    }

    if (!this.familyMemberRepo) {
      throw new ForbiddenException('Database is not configured');
    }

    const membership = await this.familyMemberRepo.findOne({
      where: {
        familyGroupId: familyId,
        userId: user.id,
        status: FamilyMemberStatus.ACTIVE,
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this family group');
    }

    request.familyMembership = {
      memberId: membership.id,
      familyGroupId: membership.familyGroupId,
      userId: membership.userId,
      role: membership.role,
    };

    return true;
  }
}
