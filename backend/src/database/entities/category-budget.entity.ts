import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { BudgetEntity } from './budget.entity.js';
import { CategoryEntity } from './category.entity.js';

@Entity('category_budgets')
@Check('chk_category_budgets_limit_non_negative', 'limit_amount >= 0')
@Index('uq_category_budgets_budget_category', ['budgetId', 'categoryId'], { unique: true })
export class CategoryBudgetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'budget_id', type: 'uuid' })
  budgetId: string;

  @ManyToOne('BudgetEntity', 'categoryBudgets', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_id' })
  budget: BudgetEntity;

  @Column({ name: 'category_id', type: 'uuid' })
  categoryId: string;

  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: CategoryEntity;

  @Column({ name: 'limit_amount', type: 'numeric', precision: 12, scale: 2 })
  limitAmount: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
