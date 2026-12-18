import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  ExpenseScope,
  RecurrenceFrequency,
  TransactionVisibility,
} from '../enums/database.enums.js';
import { AccountEntity } from './account.entity.js';
import { CategoryEntity } from './category.entity.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { PaymentMethodEntity } from './payment-method.entity.js';
import { UserEntity } from './user.entity.js';

export interface RecurringBeneficiaryConfigItem {
  beneficiaryUserId: string | null;
  allocationType: string;
  fixedAmount?: string;
}

@Entity('recurring_transactions')
@Index('idx_recurring_family_next_due', ['familyGroupId', 'nextDueDate'])
export class RecurringTransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid' })
  familyGroupId: string;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdBy: UserEntity;

  @Column({ name: 'paid_by_user_id', type: 'uuid' })
  paidByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'paid_by_user_id' })
  paidBy: UserEntity;

  @Column({ name: 'category_id', type: 'uuid' })
  categoryId: string;

  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: CategoryEntity;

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

  @Column({ type: 'varchar', length: 255 })
  description: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  amount: string | null;

  @Column({ name: 'is_variable', type: 'boolean', default: false })
  isVariable: boolean;

  @Column({
    name: 'expense_scope',
    type: 'enum',
    enum: ExpenseScope,
    enumName: 'expense_scope_enum',
    default: ExpenseScope.HOUSEHOLD,
  })
  expenseScope: ExpenseScope;

  @Column({
    type: 'enum',
    enum: TransactionVisibility,
    enumName: 'transaction_visibility_enum',
    default: TransactionVisibility.FAMILY,
  })
  visibility: TransactionVisibility;

  @Column({
    type: 'enum',
    enum: RecurrenceFrequency,
    enumName: 'recurrence_frequency_enum',
  })
  frequency: RecurrenceFrequency;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  @Column({ name: 'next_due_date', type: 'date' })
  nextDueDate: string;

  @Column({ name: 'beneficiary_config', type: 'jsonb', default: () => "'[]'" })
  beneficiaryConfig: RecurringBeneficiaryConfigItem[];

  @Column({ name: 'reminder_enabled', type: 'boolean', default: true })
  reminderEnabled: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
