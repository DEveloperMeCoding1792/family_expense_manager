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
import { CategoryType } from '../enums/database.enums.js';
import { FamilyGroupEntity } from './family-group.entity.js';

@Entity('categories')
@Index('idx_categories_family_type', ['familyGroupId', 'type'])
export class CategoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'family_group_id', type: 'uuid', nullable: true })
  familyGroupId: string | null;

  @ManyToOne(() => FamilyGroupEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'family_group_id' })
  familyGroup: FamilyGroupEntity | null;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  slug: string;

  @Column({
    type: 'enum',
    enum: CategoryType,
    enumName: 'category_type_enum',
  })
  type: CategoryType;

  @Column({ type: 'varchar', length: 64, default: 'tag' })
  icon: string;

  @Column({ type: 'varchar', length: 32, default: '#1e3a8a' })
  color: string;

  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
