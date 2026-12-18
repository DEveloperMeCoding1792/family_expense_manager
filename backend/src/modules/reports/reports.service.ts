import { Injectable, NotFoundException, Optional, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import PDFDocument from 'pdfkit';
import { IsNull, type Repository } from 'typeorm';
import { fromPaise, toPaise } from '../../common/utils/money.util.js';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import {
  FamilyMemberRole,
  TransactionStatus,
  TransactionType,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';
import { TransactionsService } from '../transactions/transactions.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import {
  type CalculableTransaction,
  type FinancialSummary,
  ReportsCalculationService,
} from './reports-calculation.service.js';

@Injectable()
export class ReportsService {
  constructor(
    private readonly calcService: ReportsCalculationService,
    private readonly transactionsService: TransactionsService,
    private readonly uploadsService: UploadsService,
    private readonly auditService: AuditService,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
    @Optional()
    @InjectRepository(MonthlyReportEntity)
    private readonly reportRepo?: Repository<MonthlyReportEntity>,
    @Optional()
    @InjectRepository(FamilyGroupEntity)
    private readonly familyRepo?: Repository<FamilyGroupEntity>,
  ) {}

  async getMonthlySummary(
    familyGroupId: string,
    year: number,
    month: number,
    viewerUserId?: string,
    viewerRole: FamilyMemberRole = FamilyMemberRole.ADMIN,
  ) {
    const transactions = await this.loadPeriodTransactions(
      familyGroupId,
      year,
      month,
      viewerUserId,
      viewerRole,
    );
    const summary = this.calcService.computeSummary(transactions);

    const stored = this.reportRepo
      ? await this.reportRepo.findOne({ where: { familyGroupId, year, month } })
      : null;

    return {
      familyGroupId,
      year,
      month,
      periodLabel: this.formatPeriodLabel(year, month),
      summary,
      transactions: transactions.map((t) => ({
        id: t.id,
        transactionType: t.transactionType,
        amount: t.amount,
        description: t.description,
        expenseDate: t.expenseDate,
        expenseScope: t.expenseScope,
        paidByName: t.paidByName,
        categoryName: t.categoryName,
        paymentMethodName: t.paymentMethodName,
      })),
      storedReport: stored
        ? {
            id: stored.id,
            needsRegeneration: stored.needsRegeneration,
            generatedAt: stored.generatedAt,
            hasPdf: Boolean(stored.pdfStorageKey),
          }
        : null,
    };
  }

  async listStoredReports(familyGroupId: string) {
    if (!this.reportRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.reportRepo.find({
      where: { familyGroupId },
      order: { year: 'DESC', month: 'DESC' },
    });
  }

  async generateAndSaveMonthlyReport(
    familyGroupId: string,
    year: number,
    month: number,
    actorUserId: string | null = null,
  ): Promise<{ report: MonthlyReportEntity; pdfBuffer: Buffer; summary: FinancialSummary }> {
    if (!this.reportRepo || !this.familyRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const family = await this.familyRepo.findOne({ where: { id: familyGroupId } });
    if (!family) {
      throw new NotFoundException('Family group not found');
    }

    const transactions = await this.loadPeriodTransactions(
      familyGroupId,
      year,
      month,
      undefined,
      FamilyMemberRole.ADMIN,
    );
    const summary = this.calcService.computeSummary(transactions);
    const pdfBuffer = await this.buildPdfBuffer({
      familyName: family.name,
      year,
      month,
      summary,
      transactions,
    });

    let pdfStorageKey: string | null = null;
    if (this.uploadsService.isConfigured()) {
      const uploaded = await this.uploadsService.uploadBuffer({
        familyGroupId,
        folder: 'reports',
        buffer: pdfBuffer,
        mimeType: 'application/pdf',
        extension: 'pdf',
      });
      pdfStorageKey = uploaded.storageKey;
    }

    let report = await this.reportRepo.findOne({ where: { familyGroupId, year, month } });
    const isRegeneration = Boolean(report);

    if (!report) {
      report = this.reportRepo.create({
        familyGroupId,
        year,
        month,
        totalIncome: summary.totalIncome,
        totalExpenses: summary.totalExpenses,
        netCashFlow: summary.netCashFlow,
        summarySnapshot: summary as unknown as Record<string, unknown>,
        pdfStorageKey,
        needsRegeneration: false,
        generatedByUserId: actorUserId,
        generatedAt: new Date(),
      });
    } else {
      report.totalIncome = summary.totalIncome;
      report.totalExpenses = summary.totalExpenses;
      report.netCashFlow = summary.netCashFlow;
      report.summarySnapshot = summary as unknown as Record<string, unknown>;
      report.pdfStorageKey = pdfStorageKey ?? report.pdfStorageKey;
      report.needsRegeneration = false;
      report.generatedByUserId = actorUserId;
      report.generatedAt = new Date();
    }

    const saved = await this.reportRepo.save(report);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: isRegeneration ? 'MONTHLY_REPORT_REGENERATED' : 'MONTHLY_REPORT_GENERATED',
      entityType: 'monthly_report',
      entityId: saved.id,
      metadata: { year, month, totalExpenses: summary.totalExpenses },
    });

    return { report: saved, pdfBuffer, summary };
  }

  async exportCsv(
    familyGroupId: string,
    year: number,
    month: number,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
  ): Promise<string> {
    const transactions = await this.loadPeriodTransactions(
      familyGroupId,
      year,
      month,
      viewerUserId,
      viewerRole,
    );

    const headers = [
      'Date',
      'Type',
      'Description',
      'Category',
      'Scope',
      'Paid By',
      'Payment Method',
      'Amount (INR)',
      'Beneficiary Allocations',
    ];

    const escapeCsv = (val: string | null | undefined): string => {
      const str = val ?? '';
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = transactions.map((t) => {
      const allocSummary = (t.allocations ?? [])
        .map(
          (a) =>
            `${a.beneficiaryName ?? 'Household Pool'}: ₹${a.allocatedAmount}`,
        )
        .join(' | ');

      return [
        t.expenseDate,
        t.transactionType,
        t.description,
        t.categoryName ?? '',
        t.expenseScope ?? '',
        t.paidByName ?? '',
        t.paymentMethodName ?? '',
        t.amount,
        allocSummary,
      ]
        .map((cell) => escapeCsv(cell))
        .join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }

  async getAnalytics(
    familyGroupId: string,
    year: number,
    compareYear?: number,
    compareMonth?: number,
    baseMonth?: number,
    viewerUserId?: string,
    viewerRole: FamilyMemberRole = FamilyMemberRole.ADMIN,
  ) {
    if (!this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const yearTransactions = await this.loadYearTransactions(
      familyGroupId,
      year,
      viewerUserId,
      viewerRole,
    );

    const monthlyTrend = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const monthTx = yearTransactions.filter((t) => {
        const [, txMonth] = t.expenseDate.split('-');
        return Number.parseInt(txMonth, 10) === m;
      });
      const summary = this.calcService.computeSummary(monthTx);
      return {
        month: m,
        label: this.formatPeriodLabel(year, m),
        totalExpenses: summary.totalExpenses,
        totalIncome: summary.totalIncome,
        netCashFlow: summary.netCashFlow,
        householdExpenses: summary.householdExpenses,
        personalExpenses: summary.personalExpenses,
      };
    });

    const yearlySummary = this.calcService.computeSummary(yearTransactions);

    let comparison: {
      periodA: { year: number; month: number; summary: FinancialSummary };
      periodB: { year: number; month: number; summary: FinancialSummary };
      expenseDelta: string;
    } | null = null;

    if (baseMonth && compareYear && compareMonth) {
      const txA = await this.loadPeriodTransactions(
        familyGroupId,
        year,
        baseMonth,
        viewerUserId,
        viewerRole,
      );
      const txB = await this.loadPeriodTransactions(
        familyGroupId,
        compareYear,
        compareMonth,
        viewerUserId,
        viewerRole,
      );
      const summaryA = this.calcService.computeSummary(txA);
      const summaryB = this.calcService.computeSummary(txB);
      comparison = {
        periodA: { year, month: baseMonth, summary: summaryA },
        periodB: { year: compareYear, month: compareMonth, summary: summaryB },
        expenseDelta: fromPaise(toPaise(summaryA.totalExpenses) - toPaise(summaryB.totalExpenses)),
      };
    }

    return {
      year,
      yearlySummary,
      monthlyTrend,
      comparison,
    };
  }

  private async loadPeriodTransactions(
    familyGroupId: string,
    year: number,
    month: number,
    viewerUserId?: string,
    viewerRole: FamilyMemberRole = FamilyMemberRole.ADMIN,
  ): Promise<CalculableTransaction[]> {
    if (!this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const rows = await this.txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.category', 'category')
      .leftJoinAndSelect('t.paidBy', 'paidBy')
      .leftJoinAndSelect('t.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('t.allocations', 'allocations')
      .leftJoinAndSelect('allocations.beneficiaryUser', 'beneficiaryUser')
      .leftJoinAndSelect('t.visibilityMembers', 'visibilityMembers')
      .where('t.familyGroupId = :familyGroupId', { familyGroupId })
      .andWhere('t.deletedAt IS NULL')
      .andWhere('t.status = :status', { status: TransactionStatus.CONFIRMED })
      .andWhere('t.expenseDate BETWEEN :startDate AND :endDate', { startDate, endDate })
      .orderBy('t.expenseDate', 'ASC')
      .getMany();

    const filtered = viewerUserId
      ? rows.filter((tx) =>
          this.transactionsService.canViewTransaction(tx, viewerUserId, viewerRole),
        )
      : rows;

    return filtered.map((tx) => this.toCalculable(tx));
  }

  private async loadYearTransactions(
    familyGroupId: string,
    year: number,
    viewerUserId?: string,
    viewerRole: FamilyMemberRole = FamilyMemberRole.ADMIN,
  ): Promise<CalculableTransaction[]> {
    if (!this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const rows = await this.txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.category', 'category')
      .leftJoinAndSelect('t.paidBy', 'paidBy')
      .leftJoinAndSelect('t.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('t.allocations', 'allocations')
      .leftJoinAndSelect('allocations.beneficiaryUser', 'beneficiaryUser')
      .leftJoinAndSelect('t.visibilityMembers', 'visibilityMembers')
      .where('t.familyGroupId = :familyGroupId', { familyGroupId })
      .andWhere('t.deletedAt IS NULL')
      .andWhere('t.status = :status', { status: TransactionStatus.CONFIRMED })
      .andWhere('t.expenseDate BETWEEN :startDate AND :endDate', {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
      })
      .getMany();

    const filtered = viewerUserId
      ? rows.filter((tx) =>
          this.transactionsService.canViewTransaction(tx, viewerUserId, viewerRole),
        )
      : rows;

    return filtered.map((tx) => this.toCalculable(tx));
  }

  private toCalculable(tx: TransactionEntity): CalculableTransaction {
    return {
      id: tx.id,
      transactionType: tx.transactionType,
      status: tx.status,
      amount: tx.amount,
      description: tx.description,
      expenseDate: tx.expenseDate,
      expenseScope: tx.expenseScope,
      paidByUserId: tx.paidByUserId,
      paidByName: tx.paidBy?.fullName ?? null,
      categoryId: tx.categoryId,
      categoryName: tx.category?.name ?? null,
      categoryColor: tx.category?.color ?? null,
      paymentMethodId: tx.paymentMethodId,
      paymentMethodName: tx.paymentMethod?.name ?? null,
      allocations:
        tx.allocations?.map((a) => ({
          beneficiaryUserId: a.beneficiaryUserId,
          beneficiaryName: a.beneficiaryUser?.fullName ?? null,
          allocatedAmount: a.allocatedAmount,
        })) ?? [],
      deletedAt: tx.deletedAt,
    };
  }

  private formatPeriodLabel(year: number, month: number): string {
    return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }

  private async buildPdfBuffer(params: {
    familyName: string;
    year: number;
    month: number;
    summary: FinancialSummary;
    transactions: CalculableTransaction[];
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const periodLabel = this.formatPeriodLabel(params.year, params.month);

      doc.fontSize(20).fillColor('#1e3a8a').text('Family Expense Manager');
      doc.fontSize(13).fillColor('#0f172a').text(`${params.familyName} — ${periodLabel} Report`);
      doc
        .fontSize(9)
        .fillColor('#64748b')
        .text(`Generated: ${new Date().toISOString()} (INR / Asia/Kolkata)`);
      doc.moveDown();

      doc.fontSize(12).fillColor('#0f172a').text('Financial Overview', { underline: true });
      doc.fontSize(10);
      doc.text(`Total Income: INR ${params.summary.totalIncome}`);
      doc.text(`Total Expenses: INR ${params.summary.totalExpenses}`);
      doc.text(`Net Cash Flow: INR ${params.summary.netCashFlow}`);
      doc.text(
        `Household Expenses: INR ${params.summary.householdExpenses} | Personal Expenses: INR ${params.summary.personalExpenses}`,
      );
      doc.moveDown();

      doc.fontSize(12).text('Report A: Person-wise Amount Paid', { underline: true });
      doc.fontSize(10);
      if (params.summary.paidByMember.length === 0) {
        doc.text('No expenses paid in this period.');
      } else {
        for (const row of params.summary.paidByMember) {
          doc.text(`• ${row.name}: INR ${row.amount}`);
        }
      }
      doc.moveDown();

      doc.fontSize(12).text('Report B: Person-wise Allocated Spending', { underline: true });
      doc.fontSize(10);
      for (const row of params.summary.spentByMember) {
        doc.text(`• ${row.name}: INR ${row.amount}`);
      }
      if (toPaise(params.summary.householdUnallocatedPool) > 0) {
        doc.text(`• Shared Household Pool: INR ${params.summary.householdUnallocatedPool}`);
      }
      doc.moveDown();

      doc.fontSize(12).text('Category Breakdown', { underline: true });
      doc.fontSize(10);
      for (const cat of params.summary.categoryBreakdown) {
        doc.text(`• ${cat.name} (${cat.count}): INR ${cat.amount}`);
      }
      doc.moveDown();

      doc.fontSize(12).text('Payment Method Summary', { underline: true });
      doc.fontSize(10);
      for (const pm of params.summary.paymentMethodBreakdown) {
        doc.text(`• ${pm.name} (${pm.count}): INR ${pm.amount}`);
      }
      doc.moveDown();

      doc.fontSize(12).text('Transaction Details', { underline: true });
      doc.fontSize(9);
      const visibleRows = params.transactions.filter(
        (t) => t.transactionType !== TransactionType.TRANSFER,
      );
      for (const tx of visibleRows) {
        doc.text(
          `${tx.expenseDate} | ${tx.transactionType} | ${tx.description} | ${
            tx.categoryName ?? '-'
          } | Paid by: ${tx.paidByName ?? '-'} | INR ${tx.amount}`,
        );
      }

      doc.end();
    });
  }

  getUnusedIsNullReference() {
    return IsNull;
  }
}
