import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetEntity } from '../../database/entities/budget.entity.js';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyInvitationEntity } from '../../database/entities/family-invitation.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { RefreshTokenEntity } from '../../database/entities/refresh-token.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { BudgetsModule } from '../budgets/budgets.module.js';
import { RecurringTransactionsModule } from '../recurring-transactions/recurring-transactions.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { SchedulerService } from './scheduler.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    BudgetsModule,
    ReportsModule,
    RecurringTransactionsModule,
    ...(hasDatabaseUrl
      ? [
          TypeOrmModule.forFeature([
            NotificationPreferenceEntity,
            TransactionEntity,
            BudgetEntity,
            FamilyGroupEntity,
            FamilyMemberEntity,
            FamilyInvitationEntity,
            RefreshTokenEntity,
          ]),
        ]
      : []),
  ],
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class SchedulerModule {}
