import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { CategoryBudgetEntity } from './category-budget.entity.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('budgets')
@Check('chk_budgets_month_range', 'month >= 1 AND month <= 12')
@Check('chk_budgets_total_limit_non_negative', 'total_limit >= 0')
@Index('uq_budgets_family_year_month', ['familyGroupId', 'year', 'month'], { unique: true })
export class BudgetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid' })
  familyGroupId: string;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity;

  @Column({ type: 'int' })
  year: number;

  @Column({ type: 'int' })
  month: number;

  @Column({ name: 'total_limit', type: 'numeric', precision: 12, scale: 2 })
  totalLimit: string;

  @Column({ name: 'alert_thresholds', type: 'jsonb', default: () => "'[80, 100]'" })
  alertThresholds: number[];

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdBy: UserEntity;

  @OneToMany('CategoryBudgetEntity', 'budget')
  categoryBudgets: CategoryBudgetEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
