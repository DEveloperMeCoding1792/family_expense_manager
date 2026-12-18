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
import { FamilyMemberRole, InvitationStatus } from '../enums/database.enums.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('family_invitations')
@Index('idx_family_invitations_group_status', ['familyGroupId', 'status'])
export class FamilyInvitationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid' })
  familyGroupId: string;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity;

  @Column({ name: 'invited_by_user_id', type: 'uuid' })
  invitedByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'invited_by_user_id' })
  invitedBy: UserEntity;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({
    type: 'enum',
    enum: FamilyMemberRole,
    enumName: 'family_member_role_enum',
    default: FamilyMemberRole.MEMBER,
  })
  role: FamilyMemberRole;

  @Index('uq_family_invitations_token_hash', { unique: true })
  @Column({ name: 'token_hash', type: 'varchar', length: 255 })
  tokenHash: string;

  @Index('uq_family_invitations_invite_code', { unique: true })
  @Column({ name: 'invite_code', type: 'varchar', length: 32 })
  inviteCode: string;

  @Column({
    type: 'enum',
    enum: InvitationStatus,
    enumName: 'invitation_status_enum',
    default: InvitationStatus.PENDING,
  })
  status: InvitationStatus;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'accepted_by_user_id', type: 'uuid', nullable: true })
  acceptedByUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'accepted_by_user_id' })
  acceptedBy: UserEntity | null;

  @Column({ name: 'responded_at', type: 'timestamptz', nullable: true })
  respondedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
