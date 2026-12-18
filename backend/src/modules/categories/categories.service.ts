import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';
import { CategoryEntity } from '../../database/entities/category.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { CategoryType } from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo?: Repository<CategoryEntity>,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
  ) {}

  async listCategories(
    familyGroupId: string,
    type?: CategoryType,
    includeInactive = false,
  ) {
    if (!this.categoryRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const qb = this.categoryRepo
      .createQueryBuilder('c')
      .where('(c.familyGroupId IS NULL OR c.familyGroupId = :familyGroupId)', {
        familyGroupId,
      })
      .andWhere('c.deletedAt IS NULL');

    if (type) {
      qb.andWhere('c.type = :type', { type });
    }

    if (!includeInactive) {
      qb.andWhere('c.isActive = true');
    }

    return qb.orderBy('c.isSystem', 'DESC').addOrderBy('c.name', 'ASC').getMany();
  }

  async createCategory(
    familyGroupId: string,
    actorUserId: string,
    input: { name: string; type: CategoryType; icon?: string; color?: string },
  ) {
    if (!this.categoryRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const slug = this.toSlug(input.name);
    const existing = await this.categoryRepo.findOne({
      where: { familyGroupId, slug, type: input.type, deletedAt: IsNull() },
    });
    if (existing) {
      throw new ConflictException('A category with this name already exists in your family');
    }

    const category = await this.categoryRepo.save(
      this.categoryRepo.create({
        familyGroupId,
        name: input.name.trim(),
        slug,
        type: input.type,
        icon: input.icon?.trim() || 'tag',
        color: input.color?.trim() || '#1e3a8a',
        isSystem: false,
        isActive: true,
      }),
    );

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'CATEGORY_CREATED',
      entityType: 'category',
      entityId: category.id,
      metadata: { name: category.name, type: category.type },
    });

    return category;
  }

  async updateCategory(
    familyGroupId: string,
    categoryId: string,
    actorUserId: string,
    input: { name?: string; icon?: string; color?: string; isActive?: boolean },
  ) {
    if (!this.categoryRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, familyGroupId, deletedAt: IsNull() },
    });
    if (!category) {
      throw new NotFoundException('Custom family category not found');
    }
    if (category.isSystem) {
      throw new BadRequestException('System default categories cannot be modified');
    }

    if (input.name !== undefined) {
      category.name = input.name.trim();
      category.slug = this.toSlug(input.name);
    }
    if (input.icon !== undefined) category.icon = input.icon.trim();
    if (input.color !== undefined) category.color = input.color.trim();
    if (input.isActive !== undefined) category.isActive = input.isActive;

    const updated = await this.categoryRepo.save(category);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'CATEGORY_UPDATED',
      entityType: 'category',
      entityId: category.id,
      metadata: { ...input },
    });

    return updated;
  }

  async removeOrDeactivateCategory(
    familyGroupId: string,
    categoryId: string,
    actorUserId: string,
  ) {
    if (!this.categoryRepo || !this.txRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, familyGroupId, deletedAt: IsNull() },
    });
    if (!category) {
      throw new NotFoundException('Custom family category not found');
    }
    if (category.isSystem) {
      throw new BadRequestException('System default categories cannot be deleted');
    }

    const txCount = await this.txRepo.count({
      where: { categoryId, familyGroupId },
      withDeleted: true,
    });

    if (txCount > 0) {
      category.isActive = false;
      await this.categoryRepo.save(category);

      await this.auditService.log({
        familyGroupId,
        actorUserId,
        action: 'CATEGORY_DEACTIVATED',
        entityType: 'category',
        entityId: categoryId,
        metadata: { referencedTransactions: txCount },
      });

      return { deleted: false, deactivated: true };
    }

    await this.categoryRepo.softDelete(categoryId);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'CATEGORY_DELETED',
      entityType: 'category',
      entityId: categoryId,
    });

    return { deleted: true, deactivated: false };
  }

  private toSlug(name: string): string {
    return name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
}
