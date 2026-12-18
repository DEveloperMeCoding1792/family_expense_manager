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
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import {
  ExpenseScope,
  RecurrenceFrequency,
  TransactionVisibility,
} from '../../database/enums/database.enums.js';
import { RecurringTransactionsService } from './recurring-transactions.service.js';

export class CreateRecurringDto {
  @ApiProperty({ example: 'Monthly House Rent' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  description: string;

  @ApiPropertyOptional({ example: '20000.00', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  amount?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isVariable?: boolean;

  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @ApiProperty()
  @IsUUID()
  paidByUserId: string;

  @ApiPropertyOptional({ enum: ExpenseScope, default: ExpenseScope.HOUSEHOLD })
  @IsOptional()
  @IsEnum(ExpenseScope)
  expenseScope?: ExpenseScope;

  @ApiPropertyOptional({ enum: TransactionVisibility, default: TransactionVisibility.FAMILY })
  @IsOptional()
  @IsEnum(TransactionVisibility)
  visibility?: TransactionVisibility;

  @ApiProperty({ enum: RecurrenceFrequency })
  @IsEnum(RecurrenceFrequency)
  frequency: RecurrenceFrequency;

  @ApiProperty({ example: '2026-12-01' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;

  @ApiPropertyOptional({ example: '2027-12-01' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  reminderEnabled?: boolean;
}

export class ToggleRecurringDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class ConfirmOccurrenceDto {
  @ApiPropertyOptional({ example: '1850.00' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  actualAmount?: string;

  @ApiPropertyOptional({ example: '2026-12-16' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expenseDate?: string;
}

@ApiTags('Recurring Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId/recurring-transactions')
export class RecurringTransactionsController {
  constructor(private readonly recurringService: RecurringTransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'List recurring expense definitions' })
  list(@Param('familyId') familyId: string) {
    return this.recurringService.list(familyId);
  }

  @Get('pending')
  @ApiOperation({ summary: 'List pending recurring occurrences awaiting confirmation' })
  listPending(@Param('familyId') familyId: string) {
    return this.recurringService.listPendingOccurrences(familyId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a recurring expense definition' })
  create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRecurringDto,
  ) {
    return this.recurringService.create(familyId, user.id, dto);
  }

  @Post('generate-due')
  @ApiOperation({ summary: 'Generate pending occurrences for due recurring definitions' })
  generateDue(@Param('familyId') familyId: string) {
    return this.recurringService.generateDueOccurrences(familyId);
  }

  @Post('occurrences/:transactionId/confirm')
  @ApiOperation({ summary: 'Confirm a pending recurring occurrence (with optional variable amount)' })
  confirmOccurrence(
    @Param('familyId') familyId: string,
    @Param('transactionId') transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ConfirmOccurrenceDto,
  ) {
    return this.recurringService.confirmOccurrence(
      familyId,
      transactionId,
      user.id,
      dto.actualAmount,
      dto.expenseDate,
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Activate or pause a recurring expense definition' })
  toggle(
    @Param('familyId') familyId: string,
    @Param('id') id: string,
    @Body() dto: ToggleRecurringDto,
  ) {
    return this.recurringService.toggleActive(familyId, id, dto.isActive);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a recurring expense definition' })
  remove(@Param('familyId') familyId: string, @Param('id') id: string) {
    return this.recurringService.delete(familyId, id);
  }
}
