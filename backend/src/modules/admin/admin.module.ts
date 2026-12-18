import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { UserEntity } from '../../database/entities/user.entity.js';
import { SchedulerModule } from '../scheduler/scheduler.module.js';
import { AdminController } from './admin.controller.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    SchedulerModule,
    ...(hasDatabaseUrl
      ? [
          TypeOrmModule.forFeature([
            UserEntity,
            FamilyGroupEntity,
            TransactionEntity,
            MonthlyReportEntity,
            NotificationLogEntity,
          ]),
        ]
      : []),
  ],
  controllers: [AdminController],
})
export class AdminModule {}
