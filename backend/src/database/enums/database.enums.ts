export enum FamilyGroupStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum FamilyMemberRole {
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

export enum FamilyMemberStatus {
  ACTIVE = 'ACTIVE',
  REMOVED = 'REMOVED',
}

export enum InvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export enum CategoryType {
  EXPENSE = 'EXPENSE',
  INCOME = 'INCOME',
}

export enum AccountType {
  PERSONAL_CASH = 'PERSONAL_CASH',
  SHARED_CASH = 'SHARED_CASH',
  BANK_ACCOUNT = 'BANK_ACCOUNT',
  UPI_ACCOUNT = 'UPI_ACCOUNT',
  CREDIT_CARD = 'CREDIT_CARD',
  WALLET = 'WALLET',
  OTHER = 'OTHER',
}

export enum TransactionType {
  EXPENSE = 'EXPENSE',
  INCOME = 'INCOME',
  TRANSFER = 'TRANSFER',
}

export enum ExpenseScope {
  HOUSEHOLD = 'HOUSEHOLD',
  PERSONAL = 'PERSONAL',
}

export enum TransactionVisibility {
  FAMILY = 'FAMILY',
  PRIVATE = 'PRIVATE',
  SELECTED_MEMBERS = 'SELECTED_MEMBERS',
}

export enum TransactionStatus {
  CONFIRMED = 'CONFIRMED',
  PENDING_CONFIRMATION = 'PENDING_CONFIRMATION',
}

export enum AllocationType {
  HOUSEHOLD_EQUAL = 'HOUSEHOLD_EQUAL',
  HOUSEHOLD_CUSTOM = 'HOUSEHOLD_CUSTOM',
  HOUSEHOLD_POOL = 'HOUSEHOLD_POOL',
  PERSONAL = 'PERSONAL',
}

export enum RecurrenceFrequency {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}

export enum NotificationChannel {
  PUSH = 'PUSH',
  EMAIL = 'EMAIL',
}

export enum NotificationDeliveryStatus {
  SENT = 'SENT',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
}
