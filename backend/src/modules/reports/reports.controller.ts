import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentFamilyMember, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedUser,
} from '../../common/interfaces/authenticated-request.interface.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Reports & Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('reports/monthly')
  @ApiOperation({ summary: 'Get live monthly financial summary (Report A Paid & Report B Spent)' })
  getMonthlyReport(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.reportsService.getMonthlySummary(
      familyId,
      year,
      month,
      user.id,
      membership.role,
    );
  }

  @Get('reports/history')
  @ApiOperation({ summary: 'List generated monthly reports for this family' })
  listHistory(@Param('familyId') familyId: string) {
    return this.reportsService.listStoredReports(familyId);
  }

  @Post('reports/monthly/generate')
  @ApiOperation({ summary: 'Generate or regenerate and snapshot monthly PDF report' })
  async generateReport(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.reportsService.generateAndSaveMonthlyReport(
      familyId,
      year,
      month,
      user.id,
    );
    return {
      report: result.report,
      summary: result.summary,
    };
  }

  @Get('reports/monthly/pdf')
  @ApiOperation({ summary: 'Download monthly PDF financial report' })
  async downloadPdf(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const { pdfBuffer } = await this.reportsService.generateAndSaveMonthlyReport(
      familyId,
      year,
      month,
      user.id,
    );
    const filename = `family-expense-report-${year}-${String(month).padStart(2, '0')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  }

  @Get('reports/monthly/csv')
  @ApiOperation({ summary: 'Download monthly CSV transactions export' })
  async downloadCsv(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Res() res: Response,
  ) {
    const csv = await this.reportsService.exportCsv(
      familyId,
      year,
      month,
      user.id,
      membership.role,
    );
    const filename = `family-expenses-${year}-${String(month).padStart(2, '0')}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get yearly trends and period-over-period comparisons' })
  getAnalytics(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Query('baseMonth') baseMonth?: string,
    @Query('compareYear') compareYear?: string,
    @Query('compareMonth') compareMonth?: string,
  ) {
    return this.reportsService.getAnalytics(
      familyId,
      year,
      compareYear ? Number.parseInt(compareYear, 10) : undefined,
      compareMonth ? Number.parseInt(compareMonth, 10) : undefined,
      baseMonth ? Number.parseInt(baseMonth, 10) : undefined,
      user.id,
      membership.role,
    );
  }
}
