import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity.js';
import { AccountType, FamilyMemberRole } from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class AccountsService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectRepository(AccountEntity)
    private readonly accountRepo?: Repository<AccountEntity>,
  ) {}

  async listAccounts(familyGroupId: string, userId: string, role: FamilyMemberRole) {
    if (!this.accountRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const qb = this.accountRepo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.paymentMethod', 'pm')
      .leftJoinAndSelect('a.ownerUser', 'owner')
      .where('a.familyGroupId = :familyGroupId', { familyGroupId })
      .andWhere('a.deletedAt IS NULL')
      .andWhere('a.isActive = true');

    if (role !== FamilyMemberRole.ADMIN) {
      qb.andWhere('(a.isShared = true OR a.ownerUserId = :userId)', { userId });
    }

    const accounts = await qb.orderBy('a.isShared', 'DESC').addOrderBy('a.name', 'ASC').getMany();

    return accounts.map((a) => ({
      id: a.id,
      familyGroupId: a.familyGroupId,
      ownerUserId: a.ownerUserId,
      ownerName: a.ownerUser?.fullName ?? null,
      paymentMethodId: a.paymentMethodId,
      paymentMethodName: a.paymentMethod?.name ?? null,
      name: a.name,
      accountType: a.accountType,
      isShared: a.isShared,
      isActive: a.isActive,
      createdAt: a.createdAt,
    }));
  }

  async createAccount(
    familyGroupId: string,
    userId: string,
    role: FamilyMemberRole,
    input: {
      name: string;
      accountType: AccountType;
      paymentMethodId?: string | null;
      isShared?: boolean;
    },
  ) {
    if (!this.accountRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const isShared = Boolean(input.isShared);
    if (isShared && role !== FamilyMemberRole.ADMIN) {
      throw new ForbiddenException('Only family administrators can create shared household accounts');
    }

    const created = await this.accountRepo.save(
      this.accountRepo.create({
        familyGroupId,
        ownerUserId: isShared ? null : userId,
        paymentMethodId: input.paymentMethodId ?? null,
        name: input.name.trim(),
        accountType: input.accountType,
        isShared,
        isActive: true,
      }),
    );

    await this.auditService.log({
      familyGroupId,
      actorUserId: userId,
      action: 'ACCOUNT_CREATED',
      entityType: 'account',
      entityId: created.id,
      metadata: { name: created.name, accountType: created.accountType, isShared },
    });

    return created;
  }

  async updateAccount(
    familyGroupId: string,
    accountId: string,
    userId: string,
    role: FamilyMemberRole,
    input: { name?: string; paymentMethodId?: string | null; isActive?: boolean },
  ) {
    if (!this.accountRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const account = await this.accountRepo.findOne({
      where: { id: accountId, familyGroupId, deletedAt: IsNull() },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (role !== FamilyMemberRole.ADMIN && account.ownerUserId !== userId) {
      throw new ForbiddenException('You can only edit your own accounts');
    }

    if (input.name !== undefined) account.name = input.name.trim();
    if (input.paymentMethodId !== undefined) account.paymentMethodId = input.paymentMethodId;
    if (input.isActive !== undefined) account.isActive = input.isActive;

    return this.accountRepo.save(account);
  }

  async deleteAccount(
    familyGroupId: string,
    accountId: string,
    userId: string,
    role: FamilyMemberRole,
  ) {
    if (!this.accountRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const account = await this.accountRepo.findOne({
      where: { id: accountId, familyGroupId, deletedAt: IsNull() },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (role !== FamilyMemberRole.ADMIN && account.ownerUserId !== userId) {
      throw new ForbiddenException('You can only delete your own accounts');
    }

    await this.accountRepo.softDelete(accountId);
    return { deleted: true };
  }
}
