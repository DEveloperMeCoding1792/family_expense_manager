import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AllocationType } from '../enums/database.enums.js';
import type { TransactionEntity } from './transaction.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('transaction_allocations')
@Check('chk_transaction_allocations_non_negative', 'allocated_amount >= 0')
@Index('idx_transaction_allocations_tx_id', ['transactionId'])
@Index('idx_transaction_allocations_beneficiary', ['beneficiaryUserId'])
export class TransactionAllocationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId: string;

  @ManyToOne('TransactionEntity', 'allocations', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: TransactionEntity;

  @Column({ name: 'beneficiary_user_id', type: 'uuid', nullable: true })
  beneficiaryUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'beneficiary_user_id' })
  beneficiaryUser: UserEntity | null;

  @Column({ name: 'allocated_amount', type: 'numeric', precision: 12, scale: 2 })
  allocatedAmount: string;

  @Column({
    name: 'allocation_type',
    type: 'enum',
    enum: AllocationType,
    enumName: 'allocation_type_enum',
  })
  allocationType: AllocationType;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
