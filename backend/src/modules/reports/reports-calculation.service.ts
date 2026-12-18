import { Injectable } from '@nestjs/common';
import { fromPaise, subtractMoney, toPaise } from '../../common/utils/money.util.js';
import {
  ExpenseScope,
  TransactionStatus,
  TransactionType,
} from '../../database/enums/database.enums.js';

export interface CalculableAllocation {
  beneficiaryUserId: string | null;
  beneficiaryName?: string | null;
  allocatedAmount: string;
}

export interface CalculableTransaction {
  id: string;
  transactionType: TransactionType;
  status: TransactionStatus;
  amount: string;
  description: string;
  expenseDate: string;
  expenseScope: ExpenseScope | null;
  paidByUserId: string | null;
  paidByName?: string | null;
  categoryId: string | null;
  categoryName?: string | null;
  categoryColor?: string | null;
  paymentMethodId: string | null;
  paymentMethodName?: string | null;
  allocations?: CalculableAllocation[];
  deletedAt?: Date | null;
}

export interface MemberAmountRow {
  userId: string;
  name: string;
  amount: string;
}

export interface CategoryBreakdownRow {
  categoryId: string | null;
  name: string;
  color: string;
  amount: string;
  count: number;
}

export interface PaymentMethodBreakdownRow {
  paymentMethodId: string | null;
  name: string;
  amount: string;
  count: number;
}

export interface FinancialSummary {
  totalIncome: string;
  totalExpenses: string;
  netCashFlow: string;
  transactionCount: number;
  expenseCount: number;
  incomeCount: number;
  householdExpenses: string;
  personalExpenses: string;
  householdUnallocatedPool: string;
  paidByMember: MemberAmountRow[];
  spentByMember: MemberAmountRow[];
  categoryBreakdown: CategoryBreakdownRow[];
  paymentMethodBreakdown: PaymentMethodBreakdownRow[];
}

@Injectable()
export class ReportsCalculationService {
  /**
   * Computes exact INR financial totals without floating-point drift or double counting.
   * Transfers, pending recurring occurrences, and soft-deleted records are excluded.
   */
  computeSummary(transactions: ReadonlyArray<CalculableTransaction>): FinancialSummary {
    let incomePaise = 0;
    let expensePaise = 0;
    let householdPaise = 0;
    let personalPaise = 0;
    let householdPoolPaise = 0;
    let expenseCount = 0;
    let incomeCount = 0;

    const paidMap = new Map<string, { name: string; paise: number }>();
    const spentMap = new Map<string, { name: string; paise: number }>();
    const categoryMap = new Map<
      string,
      { categoryId: string | null; name: string; color: string; paise: number; count: number }
    >();
    const paymentMethodMap = new Map<
      string,
      { paymentMethodId: string | null; name: string; paise: number; count: number }
    >();

    for (const tx of transactions) {
      if (tx.deletedAt) continue;
      if (tx.status !== TransactionStatus.CONFIRMED) continue;
      if (tx.transactionType === TransactionType.TRANSFER) continue;

      const amountPaise = toPaise(tx.amount);

      if (tx.transactionType === TransactionType.INCOME) {
        incomePaise += amountPaise;
        incomeCount += 1;
        continue;
      }

      if (tx.transactionType !== TransactionType.EXPENSE) {
        continue;
      }

      expensePaise += amountPaise;
      expenseCount += 1;

      if (tx.expenseScope === ExpenseScope.PERSONAL) {
        personalPaise += amountPaise;
      } else {
        householdPaise += amountPaise;
      }

      // Report A: Who paid how much?
      if (tx.paidByUserId) {
        const currentPaid = paidMap.get(tx.paidByUserId) ?? {
          name: tx.paidByName || 'Member',
          paise: 0,
        };
        currentPaid.paise += amountPaise;
        paidMap.set(tx.paidByUserId, currentPaid);
      }

      // Report B: How much was spent for each person (beneficiary allocations)?
      const allocations = tx.allocations ?? [];
      if (allocations.length > 0) {
        for (const alloc of allocations) {
          const allocPaise = toPaise(alloc.allocatedAmount);
          if (alloc.beneficiaryUserId) {
            const currentSpent = spentMap.get(alloc.beneficiaryUserId) ?? {
              name: alloc.beneficiaryName || 'Member',
              paise: 0,
            };
            currentSpent.paise += allocPaise;
            spentMap.set(alloc.beneficiaryUserId, currentSpent);
          } else {
            householdPoolPaise += allocPaise;
          }
        }
      } else if (tx.expenseScope === ExpenseScope.PERSONAL && tx.paidByUserId) {
        const currentSpent = spentMap.get(tx.paidByUserId) ?? {
          name: tx.paidByName || 'Member',
          paise: 0,
        };
        currentSpent.paise += amountPaise;
        spentMap.set(tx.paidByUserId, currentSpent);
      } else {
        householdPoolPaise += amountPaise;
      }

      // Category breakdown
      const catKey = tx.categoryId ?? 'uncategorized';
      const currentCat = categoryMap.get(catKey) ?? {
        categoryId: tx.categoryId,
        name: tx.categoryName || 'Uncategorized',
        color: tx.categoryColor || '#64748b',
        paise: 0,
        count: 0,
      };
      currentCat.paise += amountPaise;
      currentCat.count += 1;
      categoryMap.set(catKey, currentCat);

      // Payment method breakdown
      const pmKey = tx.paymentMethodId ?? 'unspecified';
      const currentPm = paymentMethodMap.get(pmKey) ?? {
        paymentMethodId: tx.paymentMethodId,
        name: tx.paymentMethodName || 'Unspecified',
        paise: 0,
        count: 0,
      };
      currentPm.paise += amountPaise;
      currentPm.count += 1;
      paymentMethodMap.set(pmKey, currentPm);
    }

    const totalIncome = fromPaise(incomePaise);
    const totalExpenses = fromPaise(expensePaise);

    return {
      totalIncome,
      totalExpenses,
      netCashFlow: subtractMoney(totalIncome, totalExpenses),
      transactionCount: expenseCount + incomeCount,
      expenseCount,
      incomeCount,
      householdExpenses: fromPaise(householdPaise),
      personalExpenses: fromPaise(personalPaise),
      householdUnallocatedPool: fromPaise(householdPoolPaise),
      paidByMember: Array.from(paidMap.entries())
        .map(([userId, data]) => ({
          userId,
          name: data.name,
          amount: fromPaise(data.paise),
        }))
        .sort((a, b) => toPaise(b.amount) - toPaise(a.amount)),
      spentByMember: Array.from(spentMap.entries())
        .map(([userId, data]) => ({
          userId,
          name: data.name,
          amount: fromPaise(data.paise),
        }))
        .sort((a, b) => toPaise(b.amount) - toPaise(a.amount)),
      categoryBreakdown: Array.from(categoryMap.values())
        .map((row) => ({
          categoryId: row.categoryId,
          name: row.name,
          color: row.color,
          amount: fromPaise(row.paise),
          count: row.count,
        }))
        .sort((a, b) => toPaise(b.amount) - toPaise(a.amount)),
      paymentMethodBreakdown: Array.from(paymentMethodMap.values())
        .map((row) => ({
          paymentMethodId: row.paymentMethodId,
          name: row.name,
          amount: fromPaise(row.paise),
          count: row.count,
        }))
        .sort((a, b) => toPaise(b.amount) - toPaise(a.amount)),
    };
  }
}
