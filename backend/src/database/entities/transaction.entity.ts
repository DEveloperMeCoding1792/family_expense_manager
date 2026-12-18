import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  ExpenseScope,
  TransactionStatus,
  TransactionType,
  TransactionVisibility,
} from '../enums/database.enums.js';
import { AccountEntity } from './account.entity.js';
import { CategoryEntity } from './category.entity.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { PaymentMethodEntity } from './payment-method.entity.js';
import { RecurringTransactionEntity } from './recurring-transaction.entity.js';
import type { TransactionAllocationEntity } from './transaction-allocation.entity.js';
import type { TransactionVisibilityMemberEntity } from './transaction-visibility-member.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('transactions')
@Check('chk_transactions_amount_positive', 'amount > 0')
@Index('idx_transactions_family_group_id', ['familyGroupId'])
@Index('idx_transactions_expense_date', ['expenseDate'])
@Index('idx_transactions_type', ['transactionType'])
@Index('idx_transactions_paid_by', ['paidByUserId'])
@Index('idx_transactions_category_id', ['categoryId'])
@Index('idx_transactions_visibility', ['visibility'])
@Index('idx_transactions_family_date', ['familyGroupId', 'expenseDate'])
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid' })
  familyGroupId: string;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity;

  @Column({
    name: 'transaction_type',
    type: 'enum',
    enum: TransactionType,
    enumName: 'transaction_type_enum',
  })
  transactionType: TransactionType;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount: string;

  @Column({ type: 'varchar', length: 255 })
  description: string;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId: string | null;

  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'category_id' })
  category: CategoryEntity | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdBy: UserEntity;

  @Column({ name: 'paid_by_user_id', type: 'uuid', nullable: true })
  paidByUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'paid_by_user_id' })
  paidBy: UserEntity | null;

  @Column({ name: 'received_by_user_id', type: 'uuid', nullable: true })
  receivedByUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'received_by_user_id' })
  receivedBy: UserEntity | null;

  @Column({
    name: 'expense_scope',
    type: 'enum',
    enum: ExpenseScope,
    enumName: 'expense_scope_enum',
    nullable: true,
  })
  expenseScope: ExpenseScope | null;

  @Column({
    type: 'enum',
    enum: TransactionVisibility,
    enumName: 'transaction_visibility_enum',
    default: TransactionVisibility.FAMILY,
  })
  visibility: TransactionVisibility;

  @Column({ name: 'expense_date', type: 'date' })
  expenseDate: string;

  @Column({ name: 'payment_method_id', type: 'uuid', nullable: true })
  paymentMethodId: string | null;

  @ManyToOne(() => PaymentMethodEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'payment_method_id' })
  paymentMethod: PaymentMethodEntity | null;

  @Column({ name: 'account_id', type: 'uuid', nullable: true })
  accountId: string | null;

  @ManyToOne(() => AccountEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity | null;

  @Column({ name: 'destination_account_id', type: 'uuid', nullable: true })
  destinationAccountId: string | null;

  @ManyToOne(() => AccountEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'destination_account_id' })
  destinationAccount: AccountEntity | null;

  @Column({ name: 'income_source', type: 'varchar', length: 120, nullable: true })
  incomeSource: string | null;

  @Column({ name: 'receipt_storage_key', type: 'varchar', length: 512, nullable: true })
  receiptStorageKey: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({
    type: 'enum',
    enum: TransactionStatus,
    enumName: 'transaction_status_enum',
    default: TransactionStatus.CONFIRMED,
  })
  status: TransactionStatus;

  @Column({ name: 'recurring_transaction_id', type: 'uuid', nullable: true })
  recurringTransactionId: string | null;

  @ManyToOne(() => RecurringTransactionEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'recurring_transaction_id' })
  recurringTransaction: RecurringTransactionEntity | null;

  @Column({ name: 'occurrence_date', type: 'date', nullable: true })
  occurrenceDate: string | null;

  @OneToMany('TransactionAllocationEntity', 'transaction')
  allocations: TransactionAllocationEntity[];

  @OneToMany('TransactionVisibilityMemberEntity', 'transaction')
  visibilityMembers: TransactionVisibilityMemberEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
