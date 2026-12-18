import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { AuditLogEntity } from '../../database/entities/audit-log.entity.js';

export interface RecordAuditParams {
  familyGroupId?: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  manager?: EntityManager;
}

@Injectable()
export class AuditService {
  constructor(
    @Optional()
    @InjectRepository(AuditLogEntity)
    private readonly auditRepo?: Repository<AuditLogEntity>,
  ) {}

  async log(params: RecordAuditParams): Promise<void> {
    const repo = params.manager
      ? params.manager.getRepository(AuditLogEntity)
      : this.auditRepo;

    if (!repo) {
      return;
    }

    const record = repo.create({
      familyGroupId: params.familyGroupId ?? null,
      actorUserId: params.actorUserId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadata: params.metadata ?? null,
    });

    await repo.save(record);
  }

  async findFamilyLogs(familyGroupId: string, limit = 50): Promise<AuditLogEntity[]> {
    if (!this.auditRepo) {
      return [];
    }

    return this.auditRepo.find({
      where: { familyGroupId },
      relations: { actorUser: true },
      order: { createdAt: 'DESC' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }
}
