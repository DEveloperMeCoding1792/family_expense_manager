import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, LessThanOrEqual, type Repository } from 'typeorm';
import { fromPaise, toPaise } from '../../common/utils/money.util.js';
import {
  type RecurringBeneficiaryConfigItem,
  RecurringTransactionEntity,
} from '../../database/entities/recurring-transaction.entity.js';
import { TransactionAllocationEntity } from '../../database/entities/transaction-allocation.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import {
  AllocationType,
  ExpenseScope,
  RecurrenceFrequency,
  TransactionStatus,
  TransactionType,
  TransactionVisibility,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';

export interface CreateRecurringInput {
  description: string;
  amount?: string | null;
  isVariable?: boolean;
  categoryId: string;
  paymentMethodId?: string | null;
  accountId?: string | null;
  paidByUserId: string;
  expenseScope?: ExpenseScope;
  visibility?: TransactionVisibility;
  frequency: RecurrenceFrequency;
  startDate: string;
  endDate?: string | null;
  beneficiaryConfig?: RecurringBeneficiaryConfigItem[];
  reminderEnabled?: boolean;
}

@Injectable()
export class RecurringTransactionsService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(RecurringTransactionEntity)
    private readonly recurringRepo?: Repository<RecurringTransactionEntity>,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
  ) {}

  async list(familyGroupId: string) {
    if (!this.recurringRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.recurringRepo.find({
      where: { familyGroupId, deletedAt: IsNull() },
      relations: { category: true, paidBy: true, paymentMethod: true },
      order: { nextDueDate: 'ASC' },
    });
  }

  async listPendingOccurrences(familyGroupId: string) {
    if (!this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.txRepo.find({
      where: {
        familyGroupId,
        status: TransactionStatus.PENDING_CONFIRMATION,
        deletedAt: IsNull(),
      },
      relations: { category: true, paidBy: true, recurringTransaction: true },
      order: { expenseDate: 'ASC' },
    });
  }

  async create(familyGroupId: string, actorUserId: string, input: CreateRecurringInput) {
    if (!this.recurringRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const isVariable = Boolean(input.isVariable);
    if (!isVariable && (!input.amount || toPaise(input.amount) <= 0)) {
      throw new BadRequestException('Fixed recurring bills require an amount greater than zero');
    }

    const normalizedAmount =
      input.amount && toPaise(input.amount) > 0 ? fromPaise(toPaise(input.amount)) : null;

    const created = await this.recurringRepo.save(
      this.recurringRepo.create({
        familyGroupId,
        createdByUserId: actorUserId,
        paidByUserId: input.paidByUserId,
        categoryId: input.categoryId,
        paymentMethodId: input.paymentMethodId ?? null,
        accountId: input.accountId ?? null,
        description: input.description.trim(),
        amount: normalizedAmount,
        isVariable,
        expenseScope: input.expenseScope ?? ExpenseScope.HOUSEHOLD,
        visibility: input.visibility ?? TransactionVisibility.FAMILY,
        frequency: input.frequency,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        nextDueDate: input.startDate,
        beneficiaryConfig: input.beneficiaryConfig ?? [],
        reminderEnabled: input.reminderEnabled ?? true,
        isActive: true,
      }),
    );

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'RECURRING_CREATED',
      entityType: 'recurring_transaction',
      entityId: created.id,
      metadata: { description: created.description, frequency: created.frequency },
    });

    return created;
  }

  async toggleActive(familyGroupId: string, id: string, isActive: boolean) {
    if (!this.recurringRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const item = await this.recurringRepo.findOne({
      where: { id, familyGroupId, deletedAt: IsNull() },
    });
    if (!item) {
      throw new NotFoundException('Recurring transaction not found');
    }

    item.isActive = isActive;
    return this.recurringRepo.save(item);
  }

  async delete(familyGroupId: string, id: string) {
    if (!this.recurringRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const res = await this.recurringRepo.softDelete({ id, familyGroupId });
    if (!res.affected) {
      throw new NotFoundException('Recurring transaction not found');
    }
    return { deleted: true };
  }

  async generateDueOccurrences(familyGroupId?: string): Promise<{ createdCount: number }> {
    if (!this.dataSource || !this.recurringRepo || !this.txRepo) {
      return { createdCount: 0 };
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const dueItems = await this.recurringRepo.find({
      where: {
        ...(familyGroupId ? { familyGroupId } : {}),
        isActive: true,
        deletedAt: IsNull(),
        nextDueDate: LessThanOrEqual(todayStr),
      },
    });

    let createdCount = 0;

    for (const item of dueItems) {
      if (item.endDate && item.nextDueDate > item.endDate) {
        item.isActive = false;
        await this.recurringRepo.save(item);
        continue;
      }

      const occurrenceDate = item.nextDueDate;
      const alreadyExists = await this.txRepo.findOne({
        where: {
          recurringTransactionId: item.id,
          occurrenceDate,
          deletedAt: IsNull(),
        },
      });

      await this.dataSource.transaction(async (manager) => {
        if (!alreadyExists) {
          const placeholderAmount = item.amount ?? '1.00';
          const mTxRepo = manager.getRepository(TransactionEntity);
          const mAllocRepo = manager.getRepository(TransactionAllocationEntity);

          const pendingTx = await mTxRepo.save(
            mTxRepo.create({
              familyGroupId: item.familyGroupId,
              transactionType: TransactionType.EXPENSE,
              amount: placeholderAmount,
              description: item.description,
              categoryId: item.categoryId,
              createdByUserId: item.createdByUserId,
              paidByUserId: item.paidByUserId,
              expenseScope: item.expenseScope,
              visibility: item.visibility,
              expenseDate: occurrenceDate,
              paymentMethodId: item.paymentMethodId,
              accountId: item.accountId,
              notes: item.isVariable
                ? 'Variable recurring bill — enter actual amount and confirm.'
                : 'Recurring bill occurrence — review and confirm.',
              status: TransactionStatus.PENDING_CONFIRMATION,
              recurringTransactionId: item.id,
              occurrenceDate,
            }),
          );

          await mAllocRepo.save(
            mAllocRepo.create({
              transactionId: pendingTx.id,
              beneficiaryUserId:
                item.expenseScope === ExpenseScope.PERSONAL ? item.paidByUserId : null,
              allocatedAmount: placeholderAmount,
              allocationType:
                item.expenseScope === ExpenseScope.PERSONAL
                  ? AllocationType.PERSONAL
                  : AllocationType.HOUSEHOLD_POOL,
            }),
          );

          createdCount += 1;
        }

        const nextDate = this.advanceDate(occurrenceDate, item.frequency);
        item.nextDueDate = nextDate;
        if (item.endDate && nextDate > item.endDate) {
          item.isActive = false;
        }
        await manager.getRepository(RecurringTransactionEntity).save(item);
      });
    }

    return { createdCount };
  }

  async confirmOccurrence(
    familyGroupId: string,
    transactionId: string,
    actorUserId: string,
    actualAmount?: string,
    expenseDate?: string,
  ) {
    if (!this.dataSource || !this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const tx = await this.txRepo.findOne({
      where: {
        id: transactionId,
        familyGroupId,
        status: TransactionStatus.PENDING_CONFIRMATION,
        deletedAt: IsNull(),
      },
      relations: { allocations: true },
    });

    if (!tx) {
      throw new NotFoundException('Pending recurring occurrence not found');
    }

    const finalAmount = actualAmount ? fromPaise(toPaise(actualAmount)) : tx.amount;
    if (toPaise(finalAmount) <= 0) {
      throw new BadRequestException('Confirmed amount must be greater than zero');
    }

    await this.dataSource.transaction(async (manager) => {
      tx.amount = finalAmount;
      if (expenseDate) {
        tx.expenseDate = expenseDate;
      }
      tx.status = TransactionStatus.CONFIRMED;
      await manager.getRepository(TransactionEntity).save(tx);

      if (tx.allocations?.length === 1) {
        tx.allocations[0].allocatedAmount = finalAmount;
        await manager.getRepository(TransactionAllocationEntity).save(tx.allocations[0]);
      }

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'RECURRING_OCCURRENCE_CONFIRMED',
        entityType: 'transaction',
        entityId: tx.id,
        metadata: { amount: finalAmount },
        manager,
      });
    });

    return tx;
  }

  private advanceDate(dateStr: string, frequency: RecurrenceFrequency): string {
    const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
    const date = new Date(Date.UTC(y, m - 1, d));

    switch (frequency) {
      case RecurrenceFrequency.DAILY:
        date.setUTCDate(date.getUTCDate() + 1);
        break;
      case RecurrenceFrequency.WEEKLY:
        date.setUTCDate(date.getUTCDate() + 7);
        break;
      case RecurrenceFrequency.MONTHLY:
        date.setUTCMonth(date.getUTCMonth() + 1);
        break;
      case RecurrenceFrequency.YEARLY:
        date.setUTCFullYear(date.getUTCFullYear() + 1);
        break;
    }

    return date.toISOString().slice(0, 10);
  }
}
