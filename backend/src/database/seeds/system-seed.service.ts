import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { CategoryEntity, PaymentMethodEntity } from '../entities/index.js';
import {
  SYSTEM_EXPENSE_CATEGORIES,
  SYSTEM_INCOME_CATEGORIES,
  SYSTEM_PAYMENT_METHODS,
} from './system-defaults.js';

@Injectable()
export class SystemSeedService implements OnModuleInit {
  private readonly logger = new Logger(SystemSeedService.name);

  constructor(
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.dataSource || !this.dataSource.isInitialized) {
      return;
    }

    try {
      await this.seedSystemDefaults();
    } catch (error) {
      // Do not crash app startup if migrations have not been executed yet.
      this.logger.warn(
        `Skipping automatic system seeding until schema migrations are applied: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Idempotently inserts default expense categories, income categories, and payment methods.
   */
  async seedSystemDefaults(): Promise<{ categoriesInserted: number; paymentMethodsInserted: number }> {
    if (!this.dataSource) {
      return { categoriesInserted: 0, paymentMethodsInserted: 0 };
    }

    const categoryRepo = this.dataSource.getRepository(CategoryEntity);
    const paymentMethodRepo = this.dataSource.getRepository(PaymentMethodEntity);

    let categoriesInserted = 0;
    const allCategories = [...SYSTEM_EXPENSE_CATEGORIES, ...SYSTEM_INCOME_CATEGORIES];

    for (const seed of allCategories) {
      const existing = await categoryRepo.findOne({
        where: {
          slug: seed.slug,
          type: seed.type,
          familyGroupId: IsNull(),
        },
      });

      if (!existing) {
        await categoryRepo.save(
          categoryRepo.create({
            familyGroupId: null,
            name: seed.name,
            slug: seed.slug,
            type: seed.type,
            icon: seed.icon,
            color: seed.color,
            isSystem: true,
            isActive: true,
          }),
        );
        categoriesInserted += 1;
      }
    }

    let paymentMethodsInserted = 0;
    for (const seed of SYSTEM_PAYMENT_METHODS) {
      const existing = await paymentMethodRepo.findOne({
        where: { code: seed.code },
      });

      if (!existing) {
        await paymentMethodRepo.save(
          paymentMethodRepo.create({
            code: seed.code,
            name: seed.name,
            sortOrder: seed.sortOrder,
            isActive: true,
          }),
        );
        paymentMethodsInserted += 1;
      }
    }

    return { categoriesInserted, paymentMethodsInserted };
  }
}
