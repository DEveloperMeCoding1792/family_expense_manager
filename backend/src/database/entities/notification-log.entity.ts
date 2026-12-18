import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
} from '../enums/database.enums.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('notification_logs')
@Index('idx_notification_logs_user_created', ['userId', 'createdAt'])
@Index('idx_notification_logs_status_channel', ['status', 'channel'])
export class NotificationLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity | null;

  @Column({ name: 'family_group_id', type: 'uuid', nullable: true })
  familyGroupId: string | null;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity | null;

  @Column({ type: 'varchar', length: 255 })
  recipient: string;

  @Column({ name: 'event_type', type: 'varchar', length: 80 })
  eventType: string;

  @Column({
    type: 'enum',
    enum: NotificationChannel,
    enumName: 'notification_channel_enum',
  })
  channel: NotificationChannel;

  @Column({
    type: 'enum',
    enum: NotificationDeliveryStatus,
    enumName: 'notification_delivery_status_enum',
  })
  status: NotificationDeliveryStatus;

  @Index('uq_notification_logs_idempotency_key', { unique: true })
  @Column({ name: 'idempotency_key', type: 'varchar', length: 255, nullable: true })
  idempotencyKey: string | null;

  @Column({ name: 'provider_message_id', type: 'varchar', length: 255, nullable: true })
  providerMessageId: string | null;

  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason: string | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
