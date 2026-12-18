import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { FamilyMemberRole, FamilyMemberStatus } from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class MembersService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectRepository(FamilyMemberEntity)
    private readonly memberRepo?: Repository<FamilyMemberEntity>,
  ) {}

  async listMembers(familyGroupId: string) {
    const memberRepo = this.requireRepo();
    const members = await memberRepo.find({
      where: { familyGroupId, status: FamilyMemberStatus.ACTIVE },
      relations: { user: true },
      order: { joinedAt: 'ASC' },
    });

    return members
      .filter((m) => m.user && !m.user.deletedAt)
      .map((m) => ({
        id: m.id,
        userId: m.userId,
        familyGroupId: m.familyGroupId,
        role: m.role,
        joinedAt: m.joinedAt,
        user: {
          id: m.user.id,
          fullName: m.user.fullName,
          email: m.user.email,
          avatarUrl: m.user.avatarUrl,
          timezone: m.user.timezone,
        },
      }));
  }

  async updateRole(
    familyGroupId: string,
    memberId: string,
    role: FamilyMemberRole,
    actorUserId: string,
  ) {
    const memberRepo = this.requireRepo();
    const member = await memberRepo.findOne({
      where: { id: memberId, familyGroupId, status: FamilyMemberStatus.ACTIVE },
    });

    if (!member) {
      throw new NotFoundException('Family member not found');
    }

    if (member.role === FamilyMemberRole.ADMIN && role !== FamilyMemberRole.ADMIN) {
      const adminCount = await memberRepo.count({
        where: {
          familyGroupId,
          role: FamilyMemberRole.ADMIN,
          status: FamilyMemberStatus.ACTIVE,
        },
      });
      if (adminCount <= 1) {
        throw new BadRequestException('Cannot demote the last active family administrator');
      }
    }

    const previousRole = member.role;
    member.role = role;
    const saved = await memberRepo.save(member);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'MEMBER_ROLE_UPDATED',
      entityType: 'family_member',
      entityId: member.id,
      metadata: { previousRole, newRole: role, targetUserId: member.userId },
    });

    return saved;
  }

  async removeMember(familyGroupId: string, memberId: string, actorUserId: string) {
    const memberRepo = this.requireRepo();
    const member = await memberRepo.findOne({
      where: { id: memberId, familyGroupId, status: FamilyMemberStatus.ACTIVE },
    });

    if (!member) {
      throw new NotFoundException('Family member not found');
    }

    if (member.role === FamilyMemberRole.ADMIN) {
      const adminCount = await memberRepo.count({
        where: {
          familyGroupId,
          role: FamilyMemberRole.ADMIN,
          status: FamilyMemberStatus.ACTIVE,
        },
      });
      if (adminCount <= 1) {
        throw new BadRequestException('Cannot remove the last active family administrator');
      }
    }

    member.status = FamilyMemberStatus.REMOVED;
    await memberRepo.save(member);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'MEMBER_REMOVED',
      entityType: 'family_member',
      entityId: member.id,
      metadata: { targetUserId: member.userId },
    });

    return { removed: true };
  }

  private requireRepo(): Repository<FamilyMemberEntity> {
    if (!this.memberRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return this.memberRepo;
  }
}
