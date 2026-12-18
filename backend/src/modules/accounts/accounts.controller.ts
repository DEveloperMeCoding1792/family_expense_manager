import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CurrentFamilyMember, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedUser,
} from '../../common/interfaces/authenticated-request.interface.js';
import { AccountType } from '../../database/enums/database.enums.js';
import { AccountsService } from './accounts.service.js';

export class CreateAccountDto {
  @ApiProperty({ example: 'Sahil HDFC UPI' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ enum: AccountType })
  @IsEnum(AccountType)
  accountType: AccountType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isShared?: boolean;
}

export class UpdateAccountDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@ApiTags('Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId/accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @ApiOperation({ summary: 'List family shared and personal account labels' })
  listAccounts(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.accountsService.listAccounts(familyId, user.id, membership.role);
  }

  @Post()
  @ApiOperation({ summary: 'Create an account label (no sensitive bank credentials stored)' })
  createAccount(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Body() dto: CreateAccountDto,
  ) {
    return this.accountsService.createAccount(familyId, user.id, membership.role, dto);
  }

  @Patch(':accountId')
  @ApiOperation({ summary: 'Update an account label' })
  updateAccount(
    @Param('familyId') familyId: string,
    @Param('accountId') accountId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.accountsService.updateAccount(
      familyId,
      accountId,
      user.id,
      membership.role,
      dto,
    );
  }

  @Delete(':accountId')
  @ApiOperation({ summary: 'Soft-delete an account label' })
  deleteAccount(
    @Param('familyId') familyId: string,
    @Param('accountId') accountId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.accountsService.deleteAccount(familyId, accountId, user.id, membership.role);
  }
}
