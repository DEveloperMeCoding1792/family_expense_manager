import { AccountEntity } from './account.entity.js';
import { AuditLogEntity } from './audit-log.entity.js';
import { BudgetEntity } from './budget.entity.js';
import { CategoryBudgetEntity } from './category-budget.entity.js';
import { CategoryEntity } from './category.entity.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { FamilyInvitationEntity } from './family-invitation.entity.js';
import { FamilyMemberEntity } from './family-member.entity.js';
import { MonthlyReportEntity } from './monthly-report.entity.js';
import { NotificationLogEntity } from './notification-log.entity.js';
import { NotificationPreferenceEntity } from './notification-preference.entity.js';
import { NotificationSubscriptionEntity } from './notification-subscription.entity.js';
import { PaymentMethodEntity } from './payment-method.entity.js';
import { RecurringTransactionEntity } from './recurring-transaction.entity.js';
import { RefreshTokenEntity } from './refresh-token.entity.js';
import { TransactionAllocationEntity } from './transaction-allocation.entity.js';
import { TransactionVisibilityMemberEntity } from './transaction-visibility-member.entity.js';
import { TransactionEntity } from './transaction.entity.js';
import { UserEntity } from './user.entity.js';

export {
  AccountEntity,
  AuditLogEntity,
  BudgetEntity,
  CategoryBudgetEntity,
  CategoryEntity,
  FamilyGroupEntity,
  FamilyInvitationEntity,
  FamilyMemberEntity,
  MonthlyReportEntity,
  NotificationLogEntity,
  NotificationPreferenceEntity,
  NotificationSubscriptionEntity,
  PaymentMethodEntity,
  RecurringTransactionEntity,
  RefreshTokenEntity,
  TransactionAllocationEntity,
  TransactionEntity,
  TransactionVisibilityMemberEntity,
  UserEntity,
};

export const DATABASE_ENTITIES = [
  UserEntity,
  RefreshTokenEntity,
  FamilyGroupEntity,
  FamilyMemberEntity,
  FamilyInvitationEntity,
  CategoryEntity,
  PaymentMethodEntity,
  AccountEntity,
  RecurringTransactionEntity,
  TransactionEntity,
  TransactionAllocationEntity,
  TransactionVisibilityMemberEntity,
  BudgetEntity,
  CategoryBudgetEntity,
  NotificationPreferenceEntity,
  NotificationSubscriptionEntity,
  NotificationLogEntity,
  MonthlyReportEntity,
  AuditLogEntity,
];
