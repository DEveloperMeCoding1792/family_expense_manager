import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryEntity } from '../../database/entities/category.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl
    ? [TypeOrmModule.forFeature([CategoryEntity, TransactionEntity, FamilyMemberEntity])]
    : [],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
