import { Injectable } from '@nestjs/common';
import { fromPaise, toPaise } from '../../common/utils/money.util.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { BudgetsService } from '../budgets/budgets.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { TransactionsService } from '../transactions/transactions.service.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly budgetsService: BudgetsService,
    private readonly transactionsService: TransactionsService,
  ) {}

  async getDashboard(
    familyGroupId: string,
    year: number,
    month: number,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
  ) {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;

    const [currentReport, previousReport, budgetProgress, recent] = await Promise.all([
      this.reportsService.getMonthlySummary(
        familyGroupId,
        year,
        month,
        viewerUserId,
        viewerRole,
      ),
      this.reportsService.getMonthlySummary(
        familyGroupId,
        prevYear,
        prevMonth,
        viewerUserId,
        viewerRole,
      ),
      this.budgetsService.getMonthlyBudgetProgress(
        familyGroupId,
        year,
        month,
        viewerUserId,
        viewerRole,
      ),
      this.transactionsService.list(familyGroupId, viewerUserId, viewerRole, {
        year,
        month,
        page: 1,
        limit: 8,
        sortBy: 'expenseDate',
        sortOrder: 'DESC',
      }),
    ]);

    const daysInMonth = new Date(year, month, 0).getDate();
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() + 1 === month;
    const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;

    const currentExpensePaise = toPaise(currentReport.summary.totalExpenses);
    const previousExpensePaise = toPaise(previousReport.summary.totalExpenses);
    const dailyAverageExpense = fromPaise(Math.round(currentExpensePaise / elapsedDays));
    const deltaPaise = currentExpensePaise - previousExpensePaise;
    const deltaPercent =
      previousExpensePaise > 0
        ? Math.round((deltaPaise / previousExpensePaise) * 10000) / 100
        : null;

    return {
      period: {
        year,
        month,
        label: currentReport.periodLabel,
        daysElapsed: elapsedDays,
        daysInMonth,
      },
      kpis: {
        totalExpenses: currentReport.summary.totalExpenses,
        totalIncome: currentReport.summary.totalIncome,
        netCashFlow: currentReport.summary.netCashFlow,
        totalTransactions: currentReport.summary.transactionCount,
        dailyAverageExpense,
        householdExpenses: currentReport.summary.householdExpenses,
        personalExpenses: currentReport.summary.personalExpenses,
      },
      previousMonthComparison: {
        year: prevYear,
        month: prevMonth,
        previousExpenses: previousReport.summary.totalExpenses,
        previousIncome: previousReport.summary.totalIncome,
        expenseDelta: fromPaise(deltaPaise),
        expenseDeltaPercent: deltaPercent,
      },
      budgetProgress,
      paidByMember: currentReport.summary.paidByMember,
      spentByMember: currentReport.summary.spentByMember,
      householdUnallocatedPool: currentReport.summary.householdUnallocatedPool,
      categoryBreakdown: currentReport.summary.categoryBreakdown,
      recentTransactions: recent.items,
    };
  }
}
