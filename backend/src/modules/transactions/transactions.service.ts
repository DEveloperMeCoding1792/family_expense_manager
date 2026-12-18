import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, IsNull, type Repository } from 'typeorm';
import { fromPaise, splitEqually, toPaise } from '../../common/utils/money.util.js';
import { CategoryEntity } from '../../database/entities/category.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { TransactionAllocationEntity } from '../../database/entities/transaction-allocation.entity.js';
import { TransactionVisibilityMemberEntity } from '../../database/entities/transaction-visibility-member.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import {
  AllocationType,
  CategoryType,
  ExpenseScope,
  FamilyMemberRole,
  FamilyMemberStatus,
  TransactionStatus,
  TransactionType,
  TransactionVisibility,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import type {
  AllocationInputDto,
  CheckDuplicateTransactionDto,
  CreateTransactionDto,
  ListTransactionsQueryDto,
  UpdateTransactionDto,
} from './dto/transaction.dto.js';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly auditService: AuditService,
    private readonly uploadsService: UploadsService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
    @Optional()
    @InjectRepository(FamilyMemberEntity)
    private readonly memberRepo?: Repository<FamilyMemberEntity>,
    @Optional()
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo?: Repository<CategoryEntity>,
  ) {}

  async create(familyGroupId: string, actorUserId: string, dto: CreateTransactionDto) {
    const { dataSource } = this.requireDatabase();
    const amountPaise = toPaise(dto.amount);
    if (amountPaise <= 0) {
      throw new BadRequestException('Transaction amount must be greater than zero');
    }

    const activeMembers = await this.getActiveMemberIds(familyGroupId);
    await this.validateCategory(familyGroupId, dto.transactionType, dto.categoryId ?? null);

    const paidByUserId =
      dto.transactionType === TransactionType.EXPENSE
        ? (dto.paidByUserId ?? actorUserId)
        : (dto.paidByUserId ?? null);
    const receivedByUserId =
      dto.transactionType === TransactionType.INCOME
        ? (dto.receivedByUserId ?? actorUserId)
        : (dto.receivedByUserId ?? null);

    if (paidByUserId && !activeMembers.has(paidByUserId)) {
      throw new BadRequestException('paidByUserId must be an active member of this family');
    }
    if (receivedByUserId && !activeMembers.has(receivedByUserId)) {
      throw new BadRequestException('receivedByUserId must be an active member of this family');
    }

    const expenseScope =
      dto.transactionType === TransactionType.EXPENSE
        ? (dto.expenseScope ?? ExpenseScope.HOUSEHOLD)
        : null;

    const visibility = dto.visibility ?? TransactionVisibility.FAMILY;
    const visibleToUserIds = this.validateVisibilityMembers(
      visibility,
      dto.visibleToUserIds,
      activeMembers,
    );

    const resolvedAllocations =
      dto.transactionType === TransactionType.EXPENSE
        ? this.buildExpenseAllocations({
            amount: fromPaise(amountPaise),
            expenseScope: expenseScope ?? ExpenseScope.HOUSEHOLD,
            paidByUserId: paidByUserId ?? actorUserId,
            activeMembers,
            dto,
          })
        : [];

    const savedId = await dataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(TransactionEntity);
      const allocRepo = manager.getRepository(TransactionAllocationEntity);
      const visRepo = manager.getRepository(TransactionVisibilityMemberEntity);

      const created = await txRepo.save(
        txRepo.create({
          familyGroupId,
          transactionType: dto.transactionType,
          amount: fromPaise(amountPaise),
          description: dto.description.trim(),
          categoryId: dto.categoryId ?? null,
          createdByUserId: actorUserId,
          paidByUserId,
          receivedByUserId,
          expenseScope,
          visibility,
          expenseDate: dto.expenseDate,
          paymentMethodId: dto.paymentMethodId ?? null,
          accountId: dto.accountId ?? null,
          destinationAccountId: dto.destinationAccountId ?? null,
          incomeSource: dto.incomeSource?.trim() || null,
          receiptStorageKey: dto.receiptStorageKey?.trim() || null,
          notes: dto.notes?.trim() || null,
          status: TransactionStatus.CONFIRMED,
        }),
      );

      if (resolvedAllocations.length > 0) {
        await allocRepo.save(
          resolvedAllocations.map((alloc) =>
            allocRepo.create({
              transactionId: created.id,
              beneficiaryUserId: alloc.beneficiaryUserId,
              allocatedAmount: alloc.allocatedAmount,
              allocationType: alloc.allocationType,
            }),
          ),
        );
      }

      if (visibleToUserIds.length > 0) {
        await visRepo.save(
          visibleToUserIds.map((userId) =>
            visRepo.create({
              transactionId: created.id,
              userId,
            }),
          ),
        );
      }

      await this.markReportNeedsRegeneration(familyGroupId, dto.expenseDate, manager);

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'TRANSACTION_CREATED',
        entityType: 'transaction',
        entityId: created.id,
        metadata: {
          transactionType: created.transactionType,
          amount: created.amount,
          expenseDate: created.expenseDate,
        },
        manager,
      });

      return created.id;
    });

    return this.findOneVisible(familyGroupId, savedId, actorUserId, FamilyMemberRole.ADMIN);
  }

  async list(
    familyGroupId: string,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
    query: ListTransactionsQueryDto,
  ) {
    const { txRepo } = this.requireDatabase();
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;

    const qb = txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.category', 'category')
      .leftJoinAndSelect('t.createdBy', 'createdBy')
      .leftJoinAndSelect('t.paidBy', 'paidBy')
      .leftJoinAndSelect('t.receivedBy', 'receivedBy')
      .leftJoinAndSelect('t.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('t.allocations', 'allocations')
      .leftJoinAndSelect('allocations.beneficiaryUser', 'beneficiaryUser')
      .leftJoinAndSelect('t.visibilityMembers', 'visibilityMembers')
      .where('t.familyGroupId = :familyGroupId', { familyGroupId })
      .andWhere('t.deletedAt IS NULL');

    if (query.year && query.month) {
      const monthStart = `${query.year}-${String(query.month).padStart(2, '0')}-01`;
      const lastDay = new Date(query.year, query.month, 0).getDate();
      const monthEnd = `${query.year}-${String(query.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      qb.andWhere('t.expenseDate BETWEEN :monthStart AND :monthEnd', { monthStart, monthEnd });
    } else if (query.year) {
      qb.andWhere('t.expenseDate BETWEEN :yearStart AND :yearEnd', {
        yearStart: `${query.year}-01-01`,
        yearEnd: `${query.year}-12-31`,
      });
    }

    if (query.startDate) {
      qb.andWhere('t.expenseDate >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate) {
      qb.andWhere('t.expenseDate <= :endDate', { endDate: query.endDate });
    }
    if (query.transactionType) {
      qb.andWhere('t.transactionType = :transactionType', {
        transactionType: query.transactionType,
      });
    }
    if (query.expenseScope) {
      qb.andWhere('t.expenseScope = :expenseScope', { expenseScope: query.expenseScope });
    }
    if (query.visibility) {
      qb.andWhere('t.visibility = :visibilityFilter', { visibilityFilter: query.visibility });
    }
    if (query.categoryId) {
      qb.andWhere('t.categoryId = :categoryId', { categoryId: query.categoryId });
    }
    if (query.paymentMethodId) {
      qb.andWhere('t.paymentMethodId = :paymentMethodId', {
        paymentMethodId: query.paymentMethodId,
      });
    }
    if (query.memberId) {
      qb.andWhere(
        '(t.paidByUserId = :memberId OR t.receivedByUserId = :memberId OR t.createdByUserId = :memberId OR allocations.beneficiaryUserId = :memberId)',
        { memberId: query.memberId },
      );
    }
    if (query.search?.trim()) {
      qb.andWhere('LOWER(t.description) LIKE :search', {
        search: `%${query.search.trim().toLowerCase()}%`,
      });
    }

    // Backend-enforced record-level visibility
    if (viewerRole !== FamilyMemberRole.ADMIN) {
      qb.andWhere(
        `(
          t.visibility = :visFamily
          OR t.createdByUserId = :viewerId
          OR t.paidByUserId = :viewerId
          OR t.receivedByUserId = :viewerId
          OR EXISTS (
            SELECT 1 FROM transaction_allocations ta
            WHERE ta.transaction_id = t.id AND ta.beneficiary_user_id = :viewerId
          )
          OR (
            t.visibility = :visSelected
            AND EXISTS (
              SELECT 1 FROM transaction_visibility_members tvm
              WHERE tvm.transaction_id = t.id AND tvm.user_id = :viewerId
            )
          )
        )`,
        {
          visFamily: TransactionVisibility.FAMILY,
          visSelected: TransactionVisibility.SELECTED_MEMBERS,
          viewerId: viewerUserId,
        },
      );
    }

    const sortColumn =
      query.sortBy === 'amount'
        ? 't.amount'
        : query.sortBy === 'createdAt'
          ? 't.createdAt'
          : 't.expenseDate';
    const sortDirection = query.sortOrder ?? 'DESC';

    qb.orderBy(sortColumn, sortDirection)
      .addOrderBy('t.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((item) => this.serializeTransaction(item)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOneVisible(
    familyGroupId: string,
    transactionId: string,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
  ) {
    const { txRepo } = this.requireDatabase();
    const tx = await txRepo.findOne({
      where: { id: transactionId, familyGroupId, deletedAt: IsNull() },
      relations: {
        category: true,
        createdBy: true,
        paidBy: true,
        receivedBy: true,
        paymentMethod: true,
        allocations: { beneficiaryUser: true },
        visibilityMembers: true,
      },
    });

    if (!tx) {
      throw new NotFoundException('Transaction not found');
    }

    if (!this.canViewTransaction(tx, viewerUserId, viewerRole)) {
      throw new ForbiddenException('You do not have permission to view this transaction');
    }

    return this.serializeTransaction(tx);
  }

  async update(
    familyGroupId: string,
    transactionId: string,
    actorUserId: string,
    actorRole: FamilyMemberRole,
    dto: UpdateTransactionDto,
  ) {
    const { dataSource, txRepo } = this.requireDatabase();

    const existing = await txRepo.findOne({
      where: { id: transactionId, familyGroupId, deletedAt: IsNull() },
      relations: { allocations: true, visibilityMembers: true },
    });

    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }

    if (actorRole !== FamilyMemberRole.ADMIN && existing.createdByUserId !== actorUserId) {
      throw new ForbiddenException('You can only edit transactions that you created');
    }

    const activeMembers = await this.getActiveMemberIds(familyGroupId);
    const nextAmount = dto.amount !== undefined ? fromPaise(toPaise(dto.amount)) : existing.amount;
    if (toPaise(nextAmount) <= 0) {
      throw new BadRequestException('Transaction amount must be greater than zero');
    }

    const nextCategoryId =
      dto.categoryId !== undefined ? dto.categoryId : existing.categoryId;
    await this.validateCategory(familyGroupId, existing.transactionType, nextCategoryId);

    const nextPaidBy =
      dto.paidByUserId !== undefined ? dto.paidByUserId : existing.paidByUserId;
    const nextReceivedBy =
      dto.receivedByUserId !== undefined ? dto.receivedByUserId : existing.receivedByUserId;

    if (nextPaidBy && !activeMembers.has(nextPaidBy)) {
      throw new BadRequestException('paidByUserId must be an active member of this family');
    }
    if (nextReceivedBy && !activeMembers.has(nextReceivedBy)) {
      throw new BadRequestException('receivedByUserId must be an active member of this family');
    }

    const nextScope =
      existing.transactionType === TransactionType.EXPENSE
        ? (dto.expenseScope ?? existing.expenseScope ?? ExpenseScope.HOUSEHOLD)
        : null;
    const nextVisibility = dto.visibility ?? existing.visibility;
    const nextVisibleMembers =
      dto.visibleToUserIds !== undefined || dto.visibility !== undefined
        ? this.validateVisibilityMembers(
            nextVisibility,
            dto.visibleToUserIds ??
              existing.visibilityMembers?.map((vm) => vm.userId) ??
              [],
            activeMembers,
          )
        : null;

    const shouldRebuildAllocations =
      existing.transactionType === TransactionType.EXPENSE &&
      (dto.amount !== undefined ||
        dto.expenseScope !== undefined ||
        dto.allocations !== undefined ||
        dto.householdSplitMode !== undefined ||
        dto.beneficiaryUserIds !== undefined ||
        dto.personalBeneficiaryUserId !== undefined);

    const nextAllocations = shouldRebuildAllocations
      ? this.buildExpenseAllocations({
          amount: nextAmount,
          expenseScope: nextScope ?? ExpenseScope.HOUSEHOLD,
          paidByUserId: nextPaidBy ?? existing.createdByUserId,
          activeMembers,
          dto,
        })
      : null;

    const previousDate = existing.expenseDate;
    const nextDate = dto.expenseDate ?? existing.expenseDate;

    await dataSource.transaction(async (manager) => {
      const mTxRepo = manager.getRepository(TransactionEntity);
      const mAllocRepo = manager.getRepository(TransactionAllocationEntity);
      const mVisRepo = manager.getRepository(TransactionVisibilityMemberEntity);

      existing.amount = nextAmount;
      if (dto.description !== undefined) existing.description = dto.description.trim();
      existing.categoryId = nextCategoryId;
      existing.paidByUserId = nextPaidBy;
      existing.receivedByUserId = nextReceivedBy;
      existing.expenseScope = nextScope;
      existing.visibility = nextVisibility;
      existing.expenseDate = nextDate;
      if (dto.paymentMethodId !== undefined) existing.paymentMethodId = dto.paymentMethodId;
      if (dto.accountId !== undefined) existing.accountId = dto.accountId;
      if (dto.destinationAccountId !== undefined) {
        existing.destinationAccountId = dto.destinationAccountId;
      }
      if (dto.incomeSource !== undefined) {
        existing.incomeSource = dto.incomeSource?.trim() || null;
      }
      if (dto.receiptStorageKey !== undefined) {
        existing.receiptStorageKey = dto.receiptStorageKey?.trim() || null;
      }
      if (dto.notes !== undefined) existing.notes = dto.notes?.trim() || null;

      await mTxRepo.save(existing);

      if (nextAllocations) {
        await mAllocRepo.delete({ transactionId: existing.id });
        if (nextAllocations.length > 0) {
          await mAllocRepo.save(
            nextAllocations.map((alloc) =>
              mAllocRepo.create({
                transactionId: existing.id,
                beneficiaryUserId: alloc.beneficiaryUserId,
                allocatedAmount: alloc.allocatedAmount,
                allocationType: alloc.allocationType,
              }),
            ),
          );
        }
      }

      if (nextVisibleMembers !== null) {
        await mVisRepo.delete({ transactionId: existing.id });
        if (nextVisibleMembers.length > 0) {
          await mVisRepo.save(
            nextVisibleMembers.map((userId) =>
              mVisRepo.create({
                transactionId: existing.id,
                userId,
              }),
            ),
          );
        }
      }

      await this.markReportNeedsRegeneration(familyGroupId, previousDate, manager);
      if (nextDate !== previousDate) {
        await this.markReportNeedsRegeneration(familyGroupId, nextDate, manager);
      }

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'TRANSACTION_UPDATED',
        entityType: 'transaction',
        entityId: existing.id,
        metadata: { amount: existing.amount, expenseDate: existing.expenseDate },
        manager,
      });
    });

    return this.findOneVisible(familyGroupId, existing.id, actorUserId, actorRole);
  }

  async softDelete(
    familyGroupId: string,
    transactionId: string,
    actorUserId: string,
    actorRole: FamilyMemberRole,
  ) {
    const { dataSource, txRepo } = this.requireDatabase();

    const existing = await txRepo.findOne({
      where: { id: transactionId, familyGroupId, deletedAt: IsNull() },
    });

    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }

    if (actorRole !== FamilyMemberRole.ADMIN && existing.createdByUserId !== actorUserId) {
      throw new ForbiddenException('You can only delete transactions that you created');
    }

    await dataSource.transaction(async (manager) => {
      await manager.getRepository(TransactionEntity).softDelete(transactionId);
      await this.markReportNeedsRegeneration(familyGroupId, existing.expenseDate, manager);

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'TRANSACTION_DELETED',
        entityType: 'transaction',
        entityId: transactionId,
        metadata: { amount: existing.amount, expenseDate: existing.expenseDate },
        manager,
      });
    });

    return { deleted: true };
  }

  async checkDuplicates(familyGroupId: string, dto: CheckDuplicateTransactionDto) {
    const { txRepo } = this.requireDatabase();
    const targetAmount = fromPaise(toPaise(dto.amount));
    const dateObj = new Date(`${dto.expenseDate}T00:00:00Z`);
    const minDate = new Date(dateObj.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const maxDate = new Date(dateObj.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const candidates = await txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.paidBy', 'paidBy')
      .where('t.familyGroupId = :familyGroupId', { familyGroupId })
      .andWhere('t.deletedAt IS NULL')
      .andWhere('t.transactionType = :transactionType', {
        transactionType: dto.transactionType,
      })
      .andWhere('t.amount = :amount', { amount: targetAmount })
      .andWhere('t.expenseDate BETWEEN :minDate AND :maxDate', { minDate, maxDate })
      .orderBy('t.expenseDate', 'DESC')
      .take(5)
      .getMany();

    const normalizedDesc = dto.description.trim().toLowerCase();
    const matches = candidates.filter((candidate) => {
      const samePayer = dto.paidByUserId && candidate.paidByUserId === dto.paidByUserId;
      const similarDesc =
        candidate.description.toLowerCase().includes(normalizedDesc) ||
        normalizedDesc.includes(candidate.description.toLowerCase());
      return samePayer || similarDesc || candidates.length > 0;
    });

    return {
      hasPotentialDuplicate: matches.length > 0,
      matches: matches.map((m) => ({
        id: m.id,
        description: m.description,
        amount: m.amount,
        expenseDate: m.expenseDate,
        paidByName: m.paidBy?.fullName ?? null,
      })),
    };
  }

  async getReceiptDownloadUrl(
    familyGroupId: string,
    transactionId: string,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
  ) {
    const tx = await this.findOneVisible(familyGroupId, transactionId, viewerUserId, viewerRole);
    if (!tx.receiptStorageKey) {
      throw new NotFoundException('This transaction has no receipt attachment');
    }

    return this.uploadsService.createSignedDownloadUrl(familyGroupId, tx.receiptStorageKey, 120);
  }

  canViewTransaction(
    tx: TransactionEntity,
    viewerUserId: string,
    viewerRole: FamilyMemberRole,
  ): boolean {
    if (viewerRole === FamilyMemberRole.ADMIN) {
      return true;
    }
    if (tx.visibility === TransactionVisibility.FAMILY) {
      return true;
    }
    if (
      tx.createdByUserId === viewerUserId ||
      tx.paidByUserId === viewerUserId ||
      tx.receivedByUserId === viewerUserId
    ) {
      return true;
    }
    if (tx.allocations?.some((alloc) => alloc.beneficiaryUserId === viewerUserId)) {
      return true;
    }
    if (
      tx.visibility === TransactionVisibility.SELECTED_MEMBERS &&
      tx.visibilityMembers?.some((member) => member.userId === viewerUserId)
    ) {
      return true;
    }
    return false;
  }

  private buildExpenseAllocations(params: {
    amount: string;
    expenseScope: ExpenseScope;
    paidByUserId: string;
    activeMembers: Set<string>;
    dto: {
      allocations?: AllocationInputDto[];
      householdSplitMode?: 'POOL' | 'EQUAL' | 'CUSTOM';
      beneficiaryUserIds?: string[];
      personalBeneficiaryUserId?: string | null;
    };
  }): Array<{
    beneficiaryUserId: string | null;
    allocatedAmount: string;
    allocationType: AllocationType;
  }> {
    const { amount, expenseScope, paidByUserId, activeMembers, dto } = params;

    if (dto.allocations && dto.allocations.length > 0) {
      let sumPaise = 0;
      const mapped = dto.allocations.map((alloc) => {
        if (alloc.beneficiaryUserId && !activeMembers.has(alloc.beneficiaryUserId)) {
          throw new BadRequestException(
            'Every allocation beneficiary must be an active member of this family',
          );
        }
        const paise = toPaise(alloc.allocatedAmount);
        if (paise < 0) {
          throw new BadRequestException('Allocation amount cannot be negative');
        }
        sumPaise += paise;
        return {
          beneficiaryUserId: alloc.beneficiaryUserId ?? null,
          allocatedAmount: fromPaise(paise),
          allocationType: alloc.allocationType,
        };
      });

      if (sumPaise !== toPaise(amount)) {
        throw new BadRequestException(
          `Allocation total (₹${fromPaise(sumPaise)}) must equal transaction amount (₹${amount})`,
        );
      }

      return mapped;
    }

    if (expenseScope === ExpenseScope.PERSONAL) {
      const beneficiary = dto.personalBeneficiaryUserId ?? paidByUserId;
      if (!activeMembers.has(beneficiary)) {
        throw new BadRequestException(
          'Personal expense beneficiary must be an active member of this family',
        );
      }
      return [
        {
          beneficiaryUserId: beneficiary,
          allocatedAmount: amount,
          allocationType: AllocationType.PERSONAL,
        },
      ];
    }

    const splitMode = dto.householdSplitMode ?? 'POOL';
    if (splitMode === 'EQUAL') {
      const targetIds =
        dto.beneficiaryUserIds && dto.beneficiaryUserIds.length > 0
          ? Array.from(new Set(dto.beneficiaryUserIds))
          : Array.from(activeMembers);

      for (const id of targetIds) {
        if (!activeMembers.has(id)) {
          throw new BadRequestException('Selected beneficiary is not an active family member');
        }
      }

      const shares = splitEqually(amount, targetIds.length);
      return targetIds.map((userId, index) => ({
        beneficiaryUserId: userId,
        allocatedAmount: shares[index],
        allocationType: AllocationType.HOUSEHOLD_EQUAL,
      }));
    }

    return [
      {
        beneficiaryUserId: null,
        allocatedAmount: amount,
        allocationType: AllocationType.HOUSEHOLD_POOL,
      },
    ];
  }

  private validateVisibilityMembers(
    visibility: TransactionVisibility,
    visibleToUserIds: string[] | undefined,
    activeMembers: Set<string>,
  ): string[] {
    if (visibility !== TransactionVisibility.SELECTED_MEMBERS) {
      return [];
    }

    const uniqueIds = Array.from(new Set(visibleToUserIds ?? []));
    for (const userId of uniqueIds) {
      if (!activeMembers.has(userId)) {
        throw new BadRequestException(
          'Selected visibility members must belong to this family group',
        );
      }
    }

    return uniqueIds;
  }

  private async validateCategory(
    familyGroupId: string,
    transactionType: TransactionType,
    categoryId: string | null,
  ) {
    if (transactionType === TransactionType.TRANSFER) {
      return;
    }

    if (!categoryId) {
      throw new BadRequestException('Category is required for expenses and income');
    }

    if (!this.categoryRepo) {
      return;
    }

    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, deletedAt: IsNull() },
    });

    if (!category || !category.isActive) {
      throw new BadRequestException('Selected category does not exist or is inactive');
    }

    if (category.familyGroupId !== null && category.familyGroupId !== familyGroupId) {
      throw new ForbiddenException('Category does not belong to this family group');
    }

    const expectedType =
      transactionType === TransactionType.EXPENSE ? CategoryType.EXPENSE : CategoryType.INCOME;
    if (category.type !== expectedType) {
      throw new BadRequestException(`Selected category must be of type ${expectedType}`);
    }
  }

  private async getActiveMemberIds(familyGroupId: string): Promise<Set<string>> {
    if (!this.memberRepo) {
      return new Set<string>();
    }
    const members = await this.memberRepo.find({
      where: { familyGroupId, status: FamilyMemberStatus.ACTIVE },
      select: { userId: true },
    });
    return new Set(members.map((m) => m.userId));
  }

  private async markReportNeedsRegeneration(
    familyGroupId: string,
    expenseDate: string,
    manager: EntityManager,
  ): Promise<void> {
    const [yearStr, monthStr] = expenseDate.split('-');
    const year = Number.parseInt(yearStr, 10);
    const month = Number.parseInt(monthStr, 10);
    if (!Number.isNaN(year) && !Number.isNaN(month)) {
      await manager
        .getRepository(MonthlyReportEntity)
        .update({ familyGroupId, year, month }, { needsRegeneration: true });
    }
  }

  private serializeTransaction(tx: TransactionEntity) {
    return {
      id: tx.id,
      familyGroupId: tx.familyGroupId,
      transactionType: tx.transactionType,
      amount: tx.amount,
      description: tx.description,
      categoryId: tx.categoryId,
      category: tx.category
        ? {
            id: tx.category.id,
            name: tx.category.name,
            icon: tx.category.icon,
            color: tx.category.color,
            type: tx.category.type,
          }
        : null,
      createdByUserId: tx.createdByUserId,
      createdByName: tx.createdBy?.fullName ?? null,
      paidByUserId: tx.paidByUserId,
      paidByName: tx.paidBy?.fullName ?? null,
      receivedByUserId: tx.receivedByUserId,
      receivedByName: tx.receivedBy?.fullName ?? null,
      expenseScope: tx.expenseScope,
      visibility: tx.visibility,
      visibleToUserIds: tx.visibilityMembers?.map((vm) => vm.userId) ?? [],
      expenseDate: tx.expenseDate,
      paymentMethodId: tx.paymentMethodId,
      paymentMethodName: tx.paymentMethod?.name ?? null,
      accountId: tx.accountId,
      destinationAccountId: tx.destinationAccountId,
      incomeSource: tx.incomeSource,
      receiptStorageKey: tx.receiptStorageKey,
      notes: tx.notes,
      status: tx.status,
      recurringTransactionId: tx.recurringTransactionId,
      allocations:
        tx.allocations?.map((a) => ({
          id: a.id,
          beneficiaryUserId: a.beneficiaryUserId,
          beneficiaryName: a.beneficiaryUser?.fullName ?? null,
          allocatedAmount: a.allocatedAmount,
          allocationType: a.allocationType,
        })) ?? [],
      createdAt: tx.createdAt,
      updatedAt: tx.updatedAt,
    };
  }

  private requireDatabase() {
    if (!this.dataSource || !this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return {
      dataSource: this.dataSource,
      txRepo: this.txRepo,
      in: In,
    };
  }
}
