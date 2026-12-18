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
import { FamilyMemberRole, FamilyMemberStatus } from '../enums/database.enums.js';
import { FamilyGroupEntity } from './family-group.entity.js';
import { UserEntity } from './user.entity.js';

@Entity('family_members')
@Index('uq_family_members_group_user', ['familyGroupId', 'userId'], { unique: true })
@Index('idx_family_members_user_id', ['userId'])
export class FamilyMemberEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid' })
  familyGroupId: string;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: FamilyMemberRole,
    enumName: 'family_member_role_enum',
    default: FamilyMemberRole.MEMBER,
  })
  role: FamilyMemberRole;

  @Column({
    type: 'enum',
    enum: FamilyMemberStatus,
    enumName: 'family_member_status_enum',
    default: FamilyMemberStatus.ACTIVE,
  })
  status: FamilyMemberStatus;

  @Column({ name: 'joined_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  joinedAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
