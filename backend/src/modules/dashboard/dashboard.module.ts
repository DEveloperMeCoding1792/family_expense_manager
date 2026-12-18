import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { BudgetsModule } from '../budgets/budgets.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    ReportsModule,
    BudgetsModule,
    TransactionsModule,
    ...(hasDatabaseUrl ? [TypeOrmModule.forFeature([FamilyMemberEntity])] : []),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
