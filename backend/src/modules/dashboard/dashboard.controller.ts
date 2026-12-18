import { Controller, Get, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentFamilyMember, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedUser,
} from '../../common/interfaces/authenticated-request.interface.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get real-time monthly family dashboard KPIs and charts' })
  getDashboard(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
  ) {
    return this.dashboardService.getDashboard(
      familyId,
      year,
      month,
      user.id,
      membership.role,
    );
  }
}
