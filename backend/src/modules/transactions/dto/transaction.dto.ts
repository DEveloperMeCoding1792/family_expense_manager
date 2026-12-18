import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  AllocationType,
  ExpenseScope,
  TransactionType,
  TransactionVisibility,
} from '../../../database/enums/database.enums.js';

export class AllocationInputDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  beneficiaryUserId?: string | null;

  @ApiProperty({ example: '500.00' })
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/, { message: 'allocatedAmount must be a valid INR amount' })
  allocatedAmount: string;

  @ApiProperty({ enum: AllocationType })
  @IsEnum(AllocationType)
  allocationType: AllocationType;
}

export class CreateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  transactionType: TransactionType;

  @ApiProperty({ example: '2000.00' })
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/, { message: 'amount must be a valid positive INR amount' })
  amount: string;

  @ApiProperty({ example: 'Monthly groceries from DMart' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paidByUserId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  receivedByUserId?: string | null;

  @ApiPropertyOptional({ enum: ExpenseScope })
  @IsOptional()
  @IsEnum(ExpenseScope)
  expenseScope?: ExpenseScope;

  @ApiPropertyOptional({ enum: TransactionVisibility, default: TransactionVisibility.FAMILY })
  @IsOptional()
  @IsEnum(TransactionVisibility)
  visibility?: TransactionVisibility;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  visibleToUserIds?: string[];

  @ApiProperty({ example: '2026-12-16' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'expenseDate must be YYYY-MM-DD' })
  expenseDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  destinationAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  incomeSource?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  receiptStorageKey?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @ApiPropertyOptional({ enum: ['POOL', 'EQUAL', 'CUSTOM'], default: 'POOL' })
  @IsOptional()
  @IsEnum(['POOL', 'EQUAL', 'CUSTOM'])
  householdSplitMode?: 'POOL' | 'EQUAL' | 'CUSTOM';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  beneficiaryUserIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  personalBeneficiaryUserId?: string | null;

  @ApiPropertyOptional({ type: [AllocationInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AllocationInputDto)
  allocations?: AllocationInputDto[];
}

export class UpdateTransactionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paidByUserId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  receivedByUserId?: string | null;

  @ApiPropertyOptional({ enum: ExpenseScope })
  @IsOptional()
  @IsEnum(ExpenseScope)
  expenseScope?: ExpenseScope;

  @ApiPropertyOptional({ enum: TransactionVisibility })
  @IsOptional()
  @IsEnum(TransactionVisibility)
  visibility?: TransactionVisibility;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  visibleToUserIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expenseDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  destinationAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  incomeSource?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  receiptStorageKey?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @ApiPropertyOptional({ enum: ['POOL', 'EQUAL', 'CUSTOM'] })
  @IsOptional()
  @IsEnum(['POOL', 'EQUAL', 'CUSTOM'])
  householdSplitMode?: 'POOL' | 'EQUAL' | 'CUSTOM';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  beneficiaryUserIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  personalBeneficiaryUserId?: string | null;

  @ApiPropertyOptional({ type: [AllocationInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AllocationInputDto)
  allocations?: AllocationInputDto[];
}

export class CheckDuplicateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  transactionType: TransactionType;

  @ApiProperty()
  @IsString()
  @Matches(/^\d+(?:\.\d{1,2})?$/)
  amount: string;

  @ApiProperty()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expenseDate: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paidByUserId?: string | null;
}

export class ListTransactionsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsEnum(TransactionType)
  transactionType?: TransactionType;

  @ApiPropertyOptional({ enum: ExpenseScope })
  @IsOptional()
  @IsEnum(ExpenseScope)
  expenseScope?: ExpenseScope;

  @ApiPropertyOptional({ enum: TransactionVisibility })
  @IsOptional()
  @IsEnum(TransactionVisibility)
  visibility?: TransactionVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  memberId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  paymentMethodId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: ['expenseDate', 'amount', 'createdAt'], default: 'expenseDate' })
  @IsOptional()
  @IsEnum(['expenseDate', 'amount', 'createdAt'])
  sortBy?: 'expenseDate' | 'amount' | 'createdAt';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], default: 'DESC' })
  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}
