import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentFamilyMember, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type {
  ActiveFamilyMembership,
  AuthenticatedUser,
} from '../../common/interfaces/authenticated-request.interface.js';
import {
  CheckDuplicateTransactionDto,
  CreateTransactionDto,
  ListTransactionsQueryDto,
  UpdateTransactionDto,
} from './dto/transaction.dto.js';
import { TransactionsService } from './transactions.service.js';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId/transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create an expense, income, or transfer transaction' })
  create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTransactionDto,
  ) {
    return this.transactionsService.create(familyId, user.id, dto);
  }

  @Post('check-duplicate')
  @ApiOperation({ summary: 'Check for potential duplicate transactions (warning only)' })
  checkDuplicate(
    @Param('familyId') familyId: string,
    @Body() dto: CheckDuplicateTransactionDto,
  ) {
    return this.transactionsService.checkDuplicates(familyId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Search, filter, sort, and paginate visible family transactions' })
  list(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Query() query: ListTransactionsQueryDto,
  ) {
    return this.transactionsService.list(familyId, user.id, membership.role, query);
  }

  @Get(':transactionId')
  @ApiOperation({ summary: 'Get transaction details (enforces visibility permissions)' })
  findOne(
    @Param('familyId') familyId: string,
    @Param('transactionId') transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.transactionsService.findOneVisible(
      familyId,
      transactionId,
      user.id,
      membership.role,
    );
  }

  @Get(':transactionId/receipt-url')
  @ApiOperation({ summary: 'Get signed download URL for attached receipt' })
  getReceiptUrl(
    @Param('familyId') familyId: string,
    @Param('transactionId') transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.transactionsService.getReceiptDownloadUrl(
      familyId,
      transactionId,
      user.id,
      membership.role,
    );
  }

  @Patch(':transactionId')
  @ApiOperation({ summary: 'Update a transaction (owner or family admin)' })
  update(
    @Param('familyId') familyId: string,
    @Param('transactionId') transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactionsService.update(
      familyId,
      transactionId,
      user.id,
      membership.role,
      dto,
    );
  }

  @Delete(':transactionId')
  @ApiOperation({ summary: 'Soft-delete a transaction (owner or family admin)' })
  remove(
    @Param('familyId') familyId: string,
    @Param('transactionId') transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentFamilyMember() membership: ActiveFamilyMembership,
  ) {
    return this.transactionsService.softDelete(
      familyGroupParam(familyId),
      transactionId,
      user.id,
      membership.role,
    );
  }
}

function familyGroupParam(familyId: string): string {
  return familyId;
}
