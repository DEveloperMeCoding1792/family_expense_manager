export type FamilyMemberRole = 'ADMIN' | 'MEMBER';
export type TransactionType = 'EXPENSE' | 'INCOME' | 'TRANSFER';
export type ExpenseScope = 'HOUSEHOLD' | 'PERSONAL';
export type TransactionVisibility = 'FAMILY' | 'PRIVATE' | 'SELECTED_MEMBERS';
export type AllocationType =
  | 'HOUSEHOLD_EQUAL'
  | 'HOUSEHOLD_CUSTOM'
  | 'HOUSEHOLD_POOL'
  | 'PERSONAL';
export type CategoryType = 'EXPENSE' | 'INCOME';
export type RecurrenceFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  timezone: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  isPlatformAdmin: boolean;
  hasGoogleLinked: boolean;
  hasPassword?: boolean;
  phone?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface FamilyGroup {
  id: string;
  name: string;
  description: string | null;
  defaultCurrency: string;
  timezone: string;
  status: 'ACTIVE' | 'ARCHIVED';
  defaultReminderTime: string;
  defaultBudgetThresholds: number[];
  myRole: FamilyMemberRole;
  memberCount?: number;
}

export interface FamilyMember {
  id: string;
  userId: string;
  familyGroupId: string;
  role: FamilyMemberRole;
  joinedAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
    timezone: string;
  };
}

export interface CategoryItem {
  id: string;
  familyGroupId: string | null;
  name: string;
  slug: string;
  type: CategoryType;
  icon: string;
  color: string;
  isSystem: boolean;
  isActive: boolean;
}

export interface PaymentMethodItem {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface AccountItem {
  id: string;
  familyGroupId: string;
  ownerUserId: string | null;
  ownerName: string | null;
  paymentMethodId: string | null;
  paymentMethodName: string | null;
  name: string;
  accountType: string;
  isShared: boolean;
  isActive: boolean;
}

export interface TransactionAllocationItem {
  id: string;
  beneficiaryUserId: string | null;
  beneficiaryName: string | null;
  allocatedAmount: string;
  allocationType: AllocationType;
}

export interface TransactionItem {
  id: string;
  familyGroupId: string;
  transactionType: TransactionType;
  amount: string;
  description: string;
  categoryId: string | null;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    type: CategoryType;
  } | null;
  createdByUserId: string;
  createdByName: string | null;
  paidByUserId: string | null;
  paidByName: string | null;
  receivedByUserId: string | null;
  receivedByName: string | null;
  expenseScope: ExpenseScope | null;
  visibility: TransactionVisibility;
  visibleToUserIds: string[];
  expenseDate: string;
  paymentMethodId: string | null;
  paymentMethodName: string | null;
  accountId: string | null;
  destinationAccountId: string | null;
  incomeSource: string | null;
  receiptStorageKey: string | null;
  notes: string | null;
  status: 'CONFIRMED' | 'PENDING_CONFIRMATION';
  allocations: TransactionAllocationItem[];
  createdAt: string;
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

export interface DashboardResponse {
  period: {
    year: number;
    month: number;
    label: string;
    daysElapsed: number;
    daysInMonth: number;
  };
  kpis: {
    totalExpenses: string;
    totalIncome: string;
    netCashFlow: string;
    totalTransactions: number;
    dailyAverageExpense: string;
    householdExpenses: string;
    personalExpenses: string;
  };
  previousMonthComparison: {
    year: number;
    month: number;
    previousExpenses: string;
    previousIncome: string;
    expenseDelta: string;
    expenseDeltaPercent: number | null;
  };
  budgetProgress: {
    budgetId: string | null;
    totalLimit: string | null;
    totalSpent: string;
    remaining: string | null;
    percentageUsed: number;
    alertThresholds: number[];
    categoryBudgets: Array<{
      id: string;
      categoryId: string;
      categoryName: string;
      categoryColor: string;
      limitAmount: string;
      spentAmount: string;
      remainingAmount: string;
      percentageUsed: number;
    }>;
  };
  paidByMember: MemberAmountRow[];
  spentByMember: MemberAmountRow[];
  householdUnallocatedPool: string;
  categoryBreakdown: CategoryBreakdownRow[];
  recentTransactions: TransactionItem[];
}
