import {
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

@Entity('notification_preferences')
@Index('idx_notification_prefs_user_family', ['userId', 'familyGroupId'])
export class NotificationPreferenceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ name: 'family_group_id', type: 'uuid', nullable: true })
  familyGroupId: string | null;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity | null;

  @Column({ name: 'push_enabled', type: 'boolean', default: true })
  pushEnabled: boolean;

  @Column({ name: 'email_enabled', type: 'boolean', default: true })
  emailEnabled: boolean;

  @Column({ name: 'daily_reminder_enabled', type: 'boolean', default: true })
  dailyReminderEnabled: boolean;

  @Column({ name: 'reminder_time', type: 'varchar', length: 5, default: '21:00' })
  reminderTime: string;

  @Column({ name: 'reminder_days', type: 'jsonb', default: () => "'[0, 1, 2, 3, 4, 5, 6]'" })
  reminderDays: number[];

  @Column({ type: 'varchar', length: 64, default: 'Asia/Kolkata' })
  timezone: string;

  @Column({ name: 'budget_alerts_enabled', type: 'boolean', default: true })
  budgetAlertsEnabled: boolean;

  @Column({ name: 'monthly_report_alerts_enabled', type: 'boolean', default: true })
  monthlyReportAlertsEnabled: boolean;

  @Column({ name: 'family_activity_alerts_enabled', type: 'boolean', default: true })
  familyActivityAlertsEnabled: boolean;

  @Column({ name: 'snoozed_until', type: 'timestamptz', nullable: true })
  snoozedUntil: Date | null;

  @Column({ name: 'no_expense_reported_date', type: 'date', nullable: true })
  noExpenseReportedDate: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
