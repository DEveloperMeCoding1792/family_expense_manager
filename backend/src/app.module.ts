import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { loadEnvConfig } from './config/env.config.js';
import { DatabaseModule } from './database/database.module.js';
import { DATABASE_ENTITIES } from './database/entities/index.js';
import { HealthModule } from './health/health.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BudgetsModule } from './modules/budgets/budgets.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { FamiliesModule } from './modules/families/families.module.js';
import { InvitationsModule } from './modules/invitations/invitations.module.js';
import { MembersModule } from './modules/members/members.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { PaymentMethodsModule } from './modules/payment-methods/payment-methods.module.js';
import { RecurringTransactionsModule } from './modules/recurring-transactions/recurring-transactions.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { SchedulerModule } from './modules/scheduler/scheduler.module.js';
import { TransactionsModule } from './modules/transactions/transactions.module.js';
import { UploadsModule } from './modules/uploads/uploads.module.js';
import { UsersModule } from './modules/users/users.module.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadEnvConfig],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    ScheduleModule.forRoot(),
    ...(hasDatabaseUrl
      ? [
          TypeOrmModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => {
              const databaseUrl = configService.get<string>('DATABASE_URL');
              const useSsl = configService.get<string>('DATABASE_SSL') === 'true';

              return {
                type: 'postgres' as const,
                url: databaseUrl,
                entities: DATABASE_ENTITIES,
                autoLoadEntities: true,
                synchronize: false,
                ssl: useSsl ? { rejectUnauthorized: false } : false,
                retryAttempts: 3,
                retryDelay: 2000,
              };
            },
          }),
        ]
      : []),
    DatabaseModule,
    AuditModule,
    EmailModule,
    UploadsModule,
    NotificationsModule,
    HealthModule,
    AuthModule,
    UsersModule,
    FamiliesModule,
    MembersModule,
    InvitationsModule,
    CategoriesModule,
    PaymentMethodsModule,
    AccountsModule,
    TransactionsModule,
    ReportsModule,
    BudgetsModule,
    DashboardModule,
    RecurringTransactionsModule,
    SchedulerModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
