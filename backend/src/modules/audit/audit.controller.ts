import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FamilyRoles } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { FamilyRolesGuard } from '../../common/guards/family-roles.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { AuditService } from './audit.service.js';

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
@Controller('families/:familyId/audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'List family administrative and financial audit history (Admin only)' })
  async listLogs(
    @Param('familyId') familyId: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 50;
    const logs = await this.auditService.findFamilyLogs(
      familyId,
      Number.isNaN(parsedLimit) ? 50 : parsedLimit,
    );

    return logs.map((entry) => ({
      id: entry.id,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      createdAt: entry.createdAt,
      actor: entry.actorUser
        ? {
            id: entry.actorUser.id,
            fullName: entry.actorUser.fullName,
            email: entry.actorUser.email,
          }
        : null,
    }));
  }
}
