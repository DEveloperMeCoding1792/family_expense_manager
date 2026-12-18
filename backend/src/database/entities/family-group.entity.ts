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
import { FamilyGroupStatus } from '../enums/database.enums.js';
import { UserEntity } from './user.entity.js';

@Entity('family_groups')
@Index('idx_family_groups_created_by', ['createdByUserId'])
export class FamilyGroupEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'default_currency', type: 'varchar', length: 10, default: 'INR' })
  defaultCurrency: string;

  @Column({ type: 'varchar', length: 64, default: 'Asia/Kolkata' })
  timezone: string;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdBy: UserEntity;

  @Column({
    type: 'enum',
    enum: FamilyGroupStatus,
    enumName: 'family_group_status_enum',
    default: FamilyGroupStatus.ACTIVE,
  })
  status: FamilyGroupStatus;

  @Column({ name: 'default_reminder_time', type: 'varchar', length: 5, default: '21:00' })
  defaultReminderTime: string;

  @Column({ name: 'default_budget_thresholds', type: 'jsonb', default: () => "'[80, 100]'" })
  defaultBudgetThresholds: number[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
