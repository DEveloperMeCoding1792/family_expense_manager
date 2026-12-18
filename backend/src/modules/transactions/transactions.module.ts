import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryEntity } from '../../database/entities/category.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { TransactionAllocationEntity } from '../../database/entities/transaction-allocation.entity.js';
import { TransactionVisibilityMemberEntity } from '../../database/entities/transaction-visibility-member.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { TransactionsController } from './transactions.controller.js';
import { TransactionsService } from './transactions.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl
    ? [
        TypeOrmModule.forFeature([
          TransactionEntity,
          TransactionAllocationEntity,
          TransactionVisibilityMemberEntity,
          FamilyMemberEntity,
          CategoryEntity,
          MonthlyReportEntity,
        ]),
      ]
    : [],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
