import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { RecurringTransactionEntity } from '../../database/entities/recurring-transaction.entity.js';
import { TransactionAllocationEntity } from '../../database/entities/transaction-allocation.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { RecurringTransactionsController } from './recurring-transactions.controller.js';
import { RecurringTransactionsService } from './recurring-transactions.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl
    ? [
        TypeOrmModule.forFeature([
          RecurringTransactionEntity,
          TransactionEntity,
          TransactionAllocationEntity,
          FamilyMemberEntity,
        ]),
      ]
    : [],
  controllers: [RecurringTransactionsController],
  providers: [RecurringTransactionsService],
  exports: [RecurringTransactionsService],
})
export class RecurringTransactionsModule {}
