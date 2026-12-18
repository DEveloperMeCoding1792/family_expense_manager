import {
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, type Repository } from 'typeorm';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import {
  FamilyGroupStatus,
  FamilyMemberRole,
  FamilyMemberStatus,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';

export interface CreateFamilyInput {
  name: string;
  description?: string;
  defaultCurrency?: string;
  timezone?: string;
  defaultReminderTime?: string;
}

export interface UpdateFamilyInput {
  name?: string;
  description?: string | null;
  defaultCurrency?: string;
  timezone?: string;
  status?: FamilyGroupStatus;
  defaultReminderTime?: string;
  defaultBudgetThresholds?: number[];
}

@Injectable()
export class FamiliesService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(FamilyGroupEntity)
    private readonly familyRepo?: Repository<FamilyGroupEntity>,
    @Optional()
    @InjectRepository(FamilyMemberEntity)
    private readonly memberRepo?: Repository<FamilyMemberEntity>,
  ) {}

  async createFamily(userId: string, input: CreateFamilyInput) {
    if (!this.dataSource) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.dataSource.transaction(async (manager) => {
      const txFamilyRepo = manager.getRepository(FamilyGroupEntity);
      const txMemberRepo = manager.getRepository(FamilyMemberEntity);
      const txPrefRepo = manager.getRepository(NotificationPreferenceEntity);

      const family = await txFamilyRepo.save(
        txFamilyRepo.create({
          name: input.name.trim(),
          description: input.description?.trim() || null,
          defaultCurrency: input.defaultCurrency?.trim() || 'INR',
          timezone: input.timezone?.trim() || 'Asia/Kolkata',
          createdByUserId: userId,
          status: FamilyGroupStatus.ACTIVE,
          defaultReminderTime: input.defaultReminderTime?.trim() || '21:00',
          defaultBudgetThresholds: [80, 100],
        }),
      );

      await txMemberRepo.save(
        txMemberRepo.create({
          familyGroupId: family.id,
          userId,
          role: FamilyMemberRole.ADMIN,
          status: FamilyMemberStatus.ACTIVE,
        }),
      );

      await txPrefRepo.save(
        txPrefRepo.create({
          userId,
          familyGroupId: family.id,
          reminderTime: family.defaultReminderTime,
          timezone: family.timezone,
        }),
      );

      await this.auditService.log({
        familyGroupId: family.id,
        actorUserId: userId,
        action: 'FAMILY_CREATED',
        entityType: 'family_group',
        entityId: family.id,
        metadata: { name: family.name },
        manager,
      });

      return this.serializeFamily(family, FamilyMemberRole.ADMIN);
    });
  }

  async listMyFamilies(userId: string) {
    if (!this.memberRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const memberships = await this.memberRepo.find({
      where: { userId, status: FamilyMemberStatus.ACTIVE },
      relations: { familyGroup: true },
      order: { joinedAt: 'ASC' },
    });

    return memberships
      .filter((m) => m.familyGroup && !m.familyGroup.deletedAt)
      .map((m) => ({
        ...this.serializeFamily(m.familyGroup, m.role),
        joinedAt: m.joinedAt,
      }));
  }

  async getFamily(familyId: string, myRole: FamilyMemberRole) {
    if (!this.familyRepo || !this.memberRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const family = await this.familyRepo.findOne({
      where: { id: familyId, deletedAt: IsNull() },
    });
    if (!family) {
      throw new NotFoundException('Family group not found');
    }

    const memberCount = await this.memberRepo.count({
      where: { familyGroupId: familyId, status: FamilyMemberStatus.ACTIVE },
    });

    return {
      ...this.serializeFamily(family, myRole),
      memberCount,
    };
  }

  async updateFamily(familyId: string, actorUserId: string, input: UpdateFamilyInput) {
    if (!this.familyRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const family = await this.familyRepo.findOne({
      where: { id: familyId, deletedAt: IsNull() },
    });
    if (!family) {
      throw new NotFoundException('Family group not found');
    }

    if (input.name !== undefined) family.name = input.name.trim();
    if (input.description !== undefined) {
      family.description = input.description ? input.description.trim() : null;
    }
    if (input.defaultCurrency !== undefined) {
      family.defaultCurrency = input.defaultCurrency.trim();
    }
    if (input.timezone !== undefined) family.timezone = input.timezone.trim();
    if (input.status !== undefined) family.status = input.status;
    if (input.defaultReminderTime !== undefined) {
      family.defaultReminderTime = input.defaultReminderTime.trim();
    }
    if (input.defaultBudgetThresholds !== undefined) {
      family.defaultBudgetThresholds = input.defaultBudgetThresholds;
    }

    const updated = await this.familyRepo.save(family);

    await this.auditService.log({
      familyGroupId: familyId,
      actorUserId,
      action: 'FAMILY_UPDATED',
      entityType: 'family_group',
      entityId: familyId,
      metadata: { ...input },
    });

    return updated;
  }

  private serializeFamily(family: FamilyGroupEntity, myRole: FamilyMemberRole) {
    return {
      id: family.id,
      name: family.name,
      description: family.description,
      defaultCurrency: family.defaultCurrency,
      timezone: family.timezone,
      createdByUserId: family.createdByUserId,
      status: family.status,
      defaultReminderTime: family.defaultReminderTime,
      defaultBudgetThresholds: family.defaultBudgetThresholds,
      createdAt: family.createdAt,
      updatedAt: family.updatedAt,
      myRole,
    };
  }
}
