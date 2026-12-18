import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('audit_logs')
@Index('idx_audit_logs_family_created', ['familyGroupId', 'createdAt'])
@Index('idx_audit_logs_actor_created', ['actorUserId', 'createdAt'])
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid', nullable: true })
  familyGroupId: string | null;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity | null;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'actor_user_id' })
  actorUser: UserEntity | null;

  @Column({ type: 'varchar', length: 100 })
  action: string;

  @Column({ name: 'entity_type', type: 'varchar', length: 80 })
  entityType: string;

  @Column({ name: 'entity_id', type: 'uuid', nullable: true })
  entityId: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
