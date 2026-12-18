import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetEntity } from '../../database/entities/budget.entity.js';
import { CategoryBudgetEntity } from '../../database/entities/category-budget.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { ReportsModule } from '../reports/reports.module.js';
import { BudgetsController } from './budgets.controller.js';
import { BudgetsService } from './budgets.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    ReportsModule,
    ...(hasDatabaseUrl
      ? [TypeOrmModule.forFeature([BudgetEntity, CategoryBudgetEntity, FamilyMemberEntity])]
      : []),
  ],
  controllers: [BudgetsController],
  providers: [BudgetsService],
  exports: [BudgetsService],
})
export class BudgetsModule {}
