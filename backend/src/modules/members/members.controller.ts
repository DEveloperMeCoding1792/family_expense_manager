import { Body, Controller, Delete, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { CurrentUser, FamilyRoles } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { FamilyRolesGuard } from '../../common/guards/family-roles.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { MembersService } from './members.service.js';

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: FamilyMemberRole })
  @IsEnum(FamilyMemberRole)
  role: FamilyMemberRole;
}

@ApiTags('Members')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
@Controller('families/:familyId/members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @ApiOperation({ summary: 'List active members of a family group' })
  listMembers(@Param('familyId') familyId: string) {
    return this.membersService.listMembers(familyId);
  }

  @Patch(':memberId/role')
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Change a family member role (Admin only)' })
  updateRole(
    @Param('familyId') familyId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberRoleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.membersService.updateRole(familyId, memberId, dto.role, user.id);
  }

  @Delete(':memberId')
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Remove a member from the family group (Admin only)' })
  removeMember(
    @Param('familyId') familyId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.membersService.removeMember(familyId, memberId, user.id);
  }
}
