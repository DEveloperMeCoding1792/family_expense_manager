import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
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
import { FamilyGroupStatus, FamilyMemberRole } from '../../database/enums/database.enums.js';
import { FamiliesService } from './families.service.js';

export class CreateFamilyDto {
  @ApiProperty({ example: 'Gupta Family' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ default: 'INR' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  defaultCurrency?: string;

  @ApiPropertyOptional({ default: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({ default: '21:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  defaultReminderTime?: string;
}

export class UpdateFamilyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  defaultCurrency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({ enum: FamilyGroupStatus })
  @IsOptional()
  @IsEnum(FamilyGroupStatus)
  status?: FamilyGroupStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  defaultReminderTime?: string;

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(200, { each: true })
  defaultBudgetThresholds?: number[];
}

@ApiTags('Families')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('families')
export class FamiliesController {
  constructor(private readonly familiesService: FamiliesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new family group (creator becomes ADMIN)' })
  createFamily(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateFamilyDto) {
    return this.familiesService.createFamily(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List family groups the current user belongs to' })
  listMyFamilies(@CurrentUser() user: AuthenticatedUser) {
    return this.familiesService.listMyFamilies(user.id);
  }

  @Get(':familyId')
  @UseGuards(FamilyMemberGuard)
  @ApiOperation({ summary: 'Get family group details' })
  getFamily(
    @Param('familyId') familyId: string,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.familiesService.getFamily(familyId, membership.role);
  }

  @Patch(':familyId')
  @UseGuards(FamilyMemberGuard, FamilyRolesGuard)
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Update family group settings (Admin only)' })
  updateFamily(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateFamilyDto,
  ) {
    return this.familiesService.updateFamily(familyId, user.id, dto);
  }
}
