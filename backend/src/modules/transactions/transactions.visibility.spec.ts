import { ForbiddenException } from '@nestjs/common';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import type { TransactionEntity } from '../../database/entities/transaction.entity.js';
import {
  FamilyMemberRole,
  TransactionVisibility,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { TransactionsService } from './transactions.service.js';

describe('Transactions Visibility & Family Isolation', () => {
  const txService = new TransactionsService(
    new AuditService(),
    new UploadsService({ get: () => '' } as never),
  );

  it('enforces PRIVATE and SELECTED_MEMBERS visibility rules against unauthorized members', () => {
    const privateTx = {
      id: 'tx-private',
      createdByUserId: 'sahil-id',
      paidByUserId: 'sahil-id',
      receivedByUserId: null,
      visibility: TransactionVisibility.PRIVATE,
      allocations: [{ beneficiaryUserId: 'sahil-id' }],
      visibilityMembers: [],
    } as unknown as TransactionEntity;

    expect(txService.canViewTransaction(privateTx, 'sahil-id', FamilyMemberRole.MEMBER)).toBe(true);
    expect(txService.canViewTransaction(privateTx, 'brother-id', FamilyMemberRole.MEMBER)).toBe(false);
    expect(txService.canViewTransaction(privateTx, 'admin-id', FamilyMemberRole.ADMIN)).toBe(true);

    const selectedTx = {
      id: 'tx-selected',
      createdByUserId: 'brother-id',
      paidByUserId: 'brother-id',
      receivedByUserId: null,
      visibility: TransactionVisibility.SELECTED_MEMBERS,
      allocations: [{ beneficiaryUserId: 'mother-id' }],
      visibilityMembers: [{ userId: 'sahil-id' }],
    } as unknown as TransactionEntity;

    expect(txService.canViewTransaction(selectedTx, 'sahil-id', FamilyMemberRole.MEMBER)).toBe(true);
    expect(txService.canViewTransaction(selectedTx, 'mother-id', FamilyMemberRole.MEMBER)).toBe(true);
    expect(txService.canViewTransaction(selectedTx, 'outsider-member', FamilyMemberRole.MEMBER)).toBe(
      false,
    );
  });

  it('blocks access in FamilyMemberGuard when user does not belong to target familyId', async () => {
    const guard = new FamilyMemberGuard({
      findOne: vi.fn().mockResolvedValue(null),
    } as never);

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'user-1' },
          params: { familyId: '550e8400-e29b-41d4-a716-446655440000' },
        }),
      }),
    };

    await expect(guard.canActivate(mockContext as never)).rejects.toThrow(ForbiddenException);
  });
});
