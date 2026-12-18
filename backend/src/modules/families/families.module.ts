import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { FamiliesController } from './families.controller.js';
import { FamiliesService } from './families.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl
    ? [
        TypeOrmModule.forFeature([
          FamilyGroupEntity,
          FamilyMemberEntity,
          NotificationPreferenceEntity,
        ]),
      ]
    : [],
  controllers: [FamiliesController],
  providers: [FamiliesService],
  exports: [FamiliesService],
})
export class FamiliesModule {}
