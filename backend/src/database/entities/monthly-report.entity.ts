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
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('monthly_reports')
@Check('chk_monthly_reports_month_range', 'month >= 1 AND month <= 12')
@Index('uq_monthly_reports_family_year_month', ['familyGroupId', 'year', 'month'], {
  unique: true,
})
export class MonthlyReportEntity {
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

  @Column({ name: 'total_income', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  totalIncome: string;

  @Column({ name: 'total_expenses', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  totalExpenses: string;

  @Column({ name: 'net_cash_flow', type: 'numeric', precision: 12, scale: 2, default: '0.00' })
  netCashFlow: string;

  @Column({ name: 'summary_snapshot', type: 'jsonb', default: () => "'{}'" })
  summarySnapshot: Record<string, unknown>;

  @Column({ name: 'pdf_storage_key', type: 'varchar', length: 512, nullable: true })
  pdfStorageKey: string | null;

  @Column({ name: 'needs_regeneration', type: 'boolean', default: false })
  needsRegeneration: boolean;

  @Column({ name: 'generated_by_user_id', type: 'uuid', nullable: true })
  generatedByUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generated_by_user_id' })
  generatedBy: UserEntity | null;

  @Column({ name: 'generated_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  generatedAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
