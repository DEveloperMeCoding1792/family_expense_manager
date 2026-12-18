import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CurrentFamilyMember,
  CurrentUser,
  FamilyRoles,
} from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { FamilyRolesGuard } from '../../common/guards/family-roles.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedUser,
} from '../../common/interfaces/authenticated-request.interface.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { BudgetsService } from './budgets.service.js';

export class CategoryBudgetInputDto {
  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiProperty({ example: '20000.00' })
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  limitAmount: string;
}

export class UpsertBudgetDto {
  @ApiProperty({ example: '100000.00' })
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  totalLimit: string;

  @ApiPropertyOptional({ type: [Number], default: [80, 100] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(200, { each: true })
  alertThresholds?: number[];

  @ApiPropertyOptional({ type: [CategoryBudgetInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryBudgetInputDto)
  categoryBudgets?: CategoryBudgetInputDto[];
}

@ApiTags('Budgets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
@Controller('families/:familyId/budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @ApiOperation({ summary: 'Get monthly budget and category progress' })
  getMonthlyBudget(
    @Param('familyId') familyId: string,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.budgetsService.getMonthlyBudgetProgress(
      familyId,
      year,
      month,
      user.id,
      membership.role,
    );
  }

  @Get('history')
  @ApiOperation({ summary: 'List monthly budget history' })
  listHistory(@Param('familyId') familyId: string) {
    return this.budgetsService.listBudgetHistory(familyId);
  }

  @Put(':year/:month')
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Create or update monthly overall & category budgets (Admin)' })
  upsertBudget(
    @Param('familyId') familyId: string,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertBudgetDto,
  ) {
    return this.budgetsService.upsertMonthlyBudget(familyId, year, month, user.id, dto);
  }
}
