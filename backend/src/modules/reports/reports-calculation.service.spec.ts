import {
  ExpenseScope,
  TransactionStatus,
  TransactionType,
} from '../../database/enums/database.enums.js';
import {
  type CalculableTransaction,
  ReportsCalculationService,
} from './reports-calculation.service.js';

describe('ReportsCalculationService — Critical Financial Tests', () => {
  const service = new ReportsCalculationService();

  it('computes Report A (Paid) and Report B (Spent) accurately without double-counting', () => {
    const transactions: CalculableTransaction[] = [
      {
        id: 'tx-1',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: '2000.00',
        description: 'Household groceries',
        expenseDate: '2026-12-10',
        expenseScope: ExpenseScope.HOUSEHOLD,
        paidByUserId: 'brother-id',
        paidByName: 'Brother',
        categoryId: 'cat-groceries',
        categoryName: 'Groceries',
        categoryColor: '#16a34a',
        paymentMethodId: 'pm-upi',
        paymentMethodName: 'UPI',
        allocations: [
          {
            beneficiaryUserId: null,
            beneficiaryName: null,
            allocatedAmount: '2000.00',
          },
        ],
      },
      {
        id: 'tx-2',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: '500.00',
        description: "Mother's medicine",
        expenseDate: '2026-12-11',
        expenseScope: ExpenseScope.PERSONAL,
        paidByUserId: 'sahil-id',
        paidByName: 'Sahil',
        categoryId: 'cat-medical',
        categoryName: 'Medical',
        categoryColor: '#dc2626',
        paymentMethodId: 'pm-upi',
        paymentMethodName: 'UPI',
        allocations: [
          {
            beneficiaryUserId: 'mother-id',
            beneficiaryName: 'Mother',
            allocatedAmount: '500.00',
          },
        ],
      },
      {
        id: 'tx-3',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: '1000.00',
        description: "Mother's personal shopping",
        expenseDate: '2026-12-12',
        expenseScope: ExpenseScope.PERSONAL,
        paidByUserId: 'mother-id',
        paidByName: 'Mother',
        categoryId: 'cat-shopping',
        categoryName: 'Shopping',
        categoryColor: '#db2777',
        paymentMethodId: 'pm-cash',
        paymentMethodName: 'Cash',
        allocations: [
          {
            beneficiaryUserId: 'mother-id',
            beneficiaryName: 'Mother',
            allocatedAmount: '1000.00',
          },
        ],
      },
    ];

    const summary = service.computeSummary(transactions);

    expect(summary.totalExpenses).toBe('3500.00');
    expect(summary.totalIncome).toBe('0.00');
    expect(summary.householdExpenses).toBe('2000.00');
    expect(summary.personalExpenses).toBe('1500.00');

    expect(summary.paidByMember).toEqual([
      { userId: 'brother-id', name: 'Brother', amount: '2000.00' },
      { userId: 'mother-id', name: 'Mother', amount: '1000.00' },
      { userId: 'sahil-id', name: 'Sahil', amount: '500.00' },
    ]);

    expect(summary.householdUnallocatedPool).toBe('2000.00');
    expect(summary.spentByMember).toEqual([
      { userId: 'mother-id', name: 'Mother', amount: '1500.00' },
    ]);
  });

  it('excludes transfers, pending recurring items, and soft-deleted transactions', () => {
    const transactions: CalculableTransaction[] = [
      {
        id: 'tx-income',
        transactionType: TransactionType.INCOME,
        status: TransactionStatus.CONFIRMED,
        amount: '50000.00',
        description: 'Monthly salary',
        expenseDate: '2026-12-01',
        expenseScope: null,
        paidByUserId: null,
        categoryId: 'cat-salary',
        categoryName: 'Salary',
        paymentMethodId: null,
      },
      {
        id: 'tx-transfer',
        transactionType: TransactionType.TRANSFER,
        status: TransactionStatus.CONFIRMED,
        amount: '10000.00',
        description: 'Bank to cash withdrawal',
        expenseDate: '2026-12-02',
        expenseScope: null,
        paidByUserId: 'sahil-id',
        categoryId: null,
        paymentMethodId: null,
      },
      {
        id: 'tx-pending',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.PENDING_CONFIRMATION,
        amount: '1500.00',
        description: 'Unconfirmed electricity bill',
        expenseDate: '2026-12-05',
        expenseScope: ExpenseScope.HOUSEHOLD,
        paidByUserId: 'sahil-id',
        categoryId: 'cat-elec',
        paymentMethodId: null,
      },
      {
        id: 'tx-deleted',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: '999.00',
        description: 'Deleted mistake',
        expenseDate: '2026-12-06',
        expenseScope: ExpenseScope.PERSONAL,
        paidByUserId: 'sahil-id',
        categoryId: 'cat-other',
        paymentMethodId: null,
        deletedAt: new Date(),
      },
      {
        id: 'tx-valid',
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: '2500.00',
        description: 'Internet bill',
        expenseDate: '2026-12-07',
        expenseScope: ExpenseScope.HOUSEHOLD,
        paidByUserId: 'sahil-id',
        paidByName: 'Sahil',
        categoryId: 'cat-internet',
        categoryName: 'Internet and mobile',
        paymentMethodId: 'pm-upi',
        paymentMethodName: 'UPI',
        allocations: [
          { beneficiaryUserId: 'sahil-id', beneficiaryName: 'Sahil', allocatedAmount: '1250.00' },
          { beneficiaryUserId: 'brother-id', beneficiaryName: 'Brother', allocatedAmount: '1250.00' },
        ],
      },
    ];

    const summary = service.computeSummary(transactions);

    expect(summary.totalIncome).toBe('50000.00');
    expect(summary.totalExpenses).toBe('2500.00');
    expect(summary.netCashFlow).toBe('47500.00');
    expect(summary.transactionCount).toBe(2);
    expect(summary.householdUnallocatedPool).toBe('0.00');
    expect(summary.spentByMember).toHaveLength(2);
  });
});
