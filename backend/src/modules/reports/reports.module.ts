import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { ReportsCalculationService } from './reports-calculation.service.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    TransactionsModule,
    ...(hasDatabaseUrl
      ? [
          TypeOrmModule.forFeature([
            TransactionEntity,
            MonthlyReportEntity,
            FamilyGroupEntity,
            FamilyMemberEntity,
          ]),
        ]
      : []),
  ],
  controllers: [ReportsController],
  providers: [ReportsCalculationService, ReportsService],
  exports: [ReportsCalculationService, ReportsService],
})
export class ReportsModule {}
