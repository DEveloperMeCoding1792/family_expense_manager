import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../../database/entities/audit-log.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { AuditController } from './audit.controller.js';
import { AuditService } from './audit.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Global()
@Module({
  imports: hasDatabaseUrl
    ? [TypeOrmModule.forFeature([AuditLogEntity, FamilyMemberEntity])]
    : [],
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
