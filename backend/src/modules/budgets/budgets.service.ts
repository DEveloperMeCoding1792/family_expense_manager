import { Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, type Repository } from 'typeorm';
import { fromPaise, subtractMoney, toPaise } from '../../common/utils/money.util.js';
import { BudgetEntity } from '../../database/entities/budget.entity.js';
import { CategoryBudgetEntity } from '../../database/entities/category-budget.entity.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';
import { ReportsService } from '../reports/reports.service.js';

export interface UpsertBudgetInput {
  totalLimit: string;
  alertThresholds?: number[];
  categoryBudgets?: Array<{ categoryId: string; limitAmount: string }>;
}

@Injectable()
export class BudgetsService {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly auditService: AuditService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(BudgetEntity)
    private readonly budgetRepo?: Repository<BudgetEntity>,
  ) {}

  async getMonthlyBudgetProgress(
    familyGroupId: string,
    year: number,
    month: number,
    viewerUserId?: string,
    viewerRole: FamilyMemberRole = FamilyMemberRole.ADMIN,
  ) {
    if (!this.budgetRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const budget = await this.budgetRepo.findOne({
      where: { familyGroupId, year, month },
      relations: { categoryBudgets: { category: true } },
    });

    const report = await this.reportsService.getMonthlySummary(
      familyGroupId,
      year,
      month,
      viewerUserId,
      viewerRole,
    );

    const spentByCategory = new Map(
      report.summary.categoryBreakdown.map((c) => [c.categoryId, c.amount]),
    );

    const totalSpent = report.summary.totalExpenses;
    const totalLimit = budget?.totalLimit ?? null;
    const remaining = totalLimit ? subtractMoney(totalLimit, totalSpent) : null;
    const percentageUsed =
      totalLimit && toPaise(totalLimit) > 0
        ? Math.round((toPaise(totalSpent) / toPaise(totalLimit)) * 10000) / 100
        : 0;

    return {
      budgetId: budget?.id ?? null,
      year,
      month,
      totalLimit,
      totalSpent,
      remaining,
      percentageUsed,
      alertThresholds: budget?.alertThresholds ?? [80, 100],
      categoryBudgets:
        budget?.categoryBudgets?.map((cb) => {
          const catSpent = spentByCategory.get(cb.categoryId) ?? '0.00';
          const catRemaining = subtractMoney(cb.limitAmount, catSpent);
          const catPercent =
            toPaise(cb.limitAmount) > 0
              ? Math.round((toPaise(catSpent) / toPaise(cb.limitAmount)) * 10000) / 100
              : 0;

          return {
            id: cb.id,
            categoryId: cb.categoryId,
            categoryName: cb.category?.name ?? 'Category',
            categoryColor: cb.category?.color ?? '#1e3a8a',
            limitAmount: cb.limitAmount,
            spentAmount: catSpent,
            remainingAmount: catRemaining,
            percentageUsed: catPercent,
          };
        }) ?? [],
    };
  }

  async upsertMonthlyBudget(
    familyGroupId: string,
    year: number,
    month: number,
    actorUserId: string,
    input: UpsertBudgetInput,
  ) {
    if (!this.dataSource) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const normalizedTotal = fromPaise(toPaise(input.totalLimit));

    await this.dataSource.transaction(async (manager) => {
      const mBudgetRepo = manager.getRepository(BudgetEntity);
      const mCatBudgetRepo = manager.getRepository(CategoryBudgetEntity);

      let budget = await mBudgetRepo.findOne({ where: { familyGroupId, year, month } });
      if (!budget) {
        budget = mBudgetRepo.create({
          familyGroupId,
          year,
          month,
          totalLimit: normalizedTotal,
          alertThresholds: input.alertThresholds ?? [80, 100],
          createdByUserId: actorUserId,
        });
      } else {
        budget.totalLimit = normalizedTotal;
        if (input.alertThresholds) {
          budget.alertThresholds = input.alertThresholds;
        }
      }

      const savedBudget = await mBudgetRepo.save(budget);

      if (input.categoryBudgets) {
        await mCatBudgetRepo.delete({ budgetId: savedBudget.id });
        if (input.categoryBudgets.length > 0) {
          await mCatBudgetRepo.save(
            input.categoryBudgets.map((cb) =>
              mCatBudgetRepo.create({
                budgetId: savedBudget.id,
                categoryId: cb.categoryId,
                limitAmount: fromPaise(toPaise(cb.limitAmount)),
              }),
            ),
          );
        }
      }

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'BUDGET_SAVED',
        entityType: 'budget',
        entityId: savedBudget.id,
        metadata: { year, month, totalLimit: normalizedTotal },
        manager,
      });
    });

    return this.getMonthlyBudgetProgress(familyGroupId, year, month);
  }

  async listBudgetHistory(familyGroupId: string) {
    if (!this.budgetRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.budgetRepo.find({
      where: { familyGroupId },
      relations: { categoryBudgets: { category: true } },
      order: { year: 'DESC', month: 'DESC' },
    });
  }
}
