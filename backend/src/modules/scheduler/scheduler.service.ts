import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, type Repository } from 'typeorm';
import { toPaise } from '../../common/utils/money.util.js';
import { BudgetEntity } from '../../database/entities/budget.entity.js';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyInvitationEntity } from '../../database/entities/family-invitation.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { RefreshTokenEntity } from '../../database/entities/refresh-token.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import {
  FamilyGroupStatus,
  FamilyMemberStatus,
  InvitationStatus,
} from '../../database/enums/database.enums.js';
import { BudgetsService } from '../budgets/budgets.service.js';
import { EmailService } from '../email/email.service.js';
import {
  buildBudgetWarningEmailHtml,
  buildDailyReminderEmailHtml,
  buildMonthlyReportEmailHtml,
} from '../email/email.templates.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { RecurringTransactionsService } from '../recurring-transactions/recurring-transactions.service.js';
import { ReportsService } from '../reports/reports.service.js';

export interface JobRunStatus {
  name: string;
  lastRunAt: string | null;
  lastStatus: 'IDLE' | 'SUCCESS' | 'ERROR';
  lastSummary?: string;
}

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);
  private readonly jobStatuses = new Map<string, JobRunStatus>([
    ['dailyReminders', { name: 'Daily Expense Reminders', lastRunAt: null, lastStatus: 'IDLE' }],
    ['budgetThresholds', { name: 'Budget Threshold Alerts', lastRunAt: null, lastStatus: 'IDLE' }],
    ['recurringOccurrences', { name: 'Recurring Occurrences', lastRunAt: null, lastStatus: 'IDLE' }],
    ['monthlyReports', { name: 'Monthly Report Generation', lastRunAt: null, lastStatus: 'IDLE' }],
    ['cleanupExpired', { name: 'Expired Invite & Token Cleanup', lastRunAt: null, lastStatus: 'IDLE' }],
  ]);

  constructor(
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
    private readonly budgetsService: BudgetsService,
    private readonly reportsService: ReportsService,
    private readonly recurringService: RecurringTransactionsService,
    @Optional()
    @InjectRepository(NotificationPreferenceEntity)
    private readonly prefRepo?: Repository<NotificationPreferenceEntity>,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
    @Optional()
    @InjectRepository(BudgetEntity)
    private readonly budgetRepo?: Repository<BudgetEntity>,
    @Optional()
    @InjectRepository(FamilyGroupEntity)
    private readonly familyRepo?: Repository<FamilyGroupEntity>,
    @Optional()
    @InjectRepository(FamilyMemberEntity)
    private readonly memberRepo?: Repository<FamilyMemberEntity>,
    @Optional()
    @InjectRepository(FamilyInvitationEntity)
    private readonly inviteRepo?: Repository<FamilyInvitationEntity>,
    @Optional()
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokenRepo?: Repository<RefreshTokenEntity>,
  ) {}

  getJobStatuses(): JobRunStatus[] {
    return Array.from(this.jobStatuses.values());
  }

  @Cron('0 */15 * * * *')
  async runDailyReminders(): Promise<void> {
    if (!this.prefRepo || !this.txRepo) return;

    try {
      const prefs = await this.prefRepo.find({
        where: { familyGroupId: IsNull(), dailyReminderEnabled: true },
        relations: { user: true },
      });

      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
      let sentCount = 0;

      for (const pref of prefs) {
        if (!pref.user || !pref.user.isActive || pref.user.deletedAt) continue;
        if (pref.snoozedUntil && pref.snoozedUntil > new Date()) continue;

        const tz = pref.timezone || pref.user.timezone || 'Asia/Kolkata';
        const localDate = this.notificationsService.getCurrentDateInTimezone(tz);
        const { weekday, timeHHMM } = this.getLocalWeekdayAndTime(tz);

        if (!pref.reminderDays.includes(weekday)) continue;
        if (timeHHMM < pref.reminderTime) continue;
        if (pref.noExpenseReportedDate === localDate) continue;

        const todayEntries = await this.txRepo.count({
          where: {
            createdByUserId: pref.userId,
            expenseDate: localDate,
            deletedAt: IsNull(),
          },
        });
        if (todayEntries > 0) continue;

        if (pref.pushEnabled) {
          await this.notificationsService.sendPushToUser({
            userId: pref.userId,
            title: 'Daily Expense Reminder',
            body: 'Did you have any expenses today? Tap to log or mark no expense today.',
            clickUrl: `${frontendUrl}/transactions/new`,
            eventType: 'DAILY_REMINDER',
            idempotencyKey: `daily-reminder-push:${pref.userId}:${localDate}`,
          });
        }

        if (pref.emailEnabled) {
          await this.emailService.sendEmail({
            to: pref.user.email,
            subject: 'Daily Expense Reminder · Family Expense Manager',
            html: buildDailyReminderEmailHtml(
              pref.user.fullName,
              `${frontendUrl}/transactions/new`,
            ),
            eventType: 'DAILY_REMINDER',
            userId: pref.userId,
            idempotencyKey: `daily-reminder-email:${pref.userId}:${localDate}`,
          });
        }

        sentCount += 1;
      }

      this.recordStatus('dailyReminders', 'SUCCESS', `Processed ${sentCount} reminders`);
    } catch (error) {
      this.recordStatus('dailyReminders', 'ERROR', String(error));
      this.logger.error('runDailyReminders failed', error);
    }
  }

  @Cron('0 10 * * * *')
  async runHourlyRecurringAndBudgets(): Promise<void> {
    if (!this.budgetRepo || !this.memberRepo || !this.familyRepo) return;

    try {
      const recurringRes = await this.recurringService.generateDueOccurrences();
      this.recordStatus(
        'recurringOccurrences',
        'SUCCESS',
        `Generated ${recurringRes.createdCount} pending occurrences`,
      );
    } catch (error) {
      this.recordStatus('recurringOccurrences', 'ERROR', String(error));
    }

    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const budgets = await this.budgetRepo.find({ where: { year, month } });
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

      for (const budget of budgets) {
        const progress = await this.budgetsService.getMonthlyBudgetProgress(
          budget.familyGroupId,
          year,
          month,
        );
        const family = await this.familyRepo.findOne({ where: { id: budget.familyGroupId } });
        if (!family) continue;

        const members = await this.memberRepo.find({
          where: { familyGroupId: budget.familyGroupId, status: FamilyMemberStatus.ACTIVE },
          relations: { user: true },
        });

        for (const threshold of budget.alertThresholds ?? [80, 100]) {
          if (progress.percentageUsed < threshold || !progress.totalLimit) continue;
          if (toPaise(progress.totalLimit) <= 0) continue;

          for (const member of members) {
            if (!member.user || member.user.deletedAt) continue;
            const pref = await this.notificationsService.getOrCreatePreferences(
              member.userId,
              null,
            );
            if (!pref.budgetAlertsEnabled) continue;

            if (pref.pushEnabled) {
              await this.notificationsService.sendPushToUser({
                userId: member.userId,
                familyGroupId: budget.familyGroupId,
                title: `Budget Alert: ${threshold}% used`,
                body: `${family.name} has reached ${progress.percentageUsed}% of this month's budget.`,
                clickUrl: `${frontendUrl}/budgets`,
                eventType: 'BUDGET_THRESHOLD',
                idempotencyKey: `budget-push:${budget.id}:${threshold}:${member.userId}`,
              });
            }

            if (pref.emailEnabled) {
              await this.emailService.sendEmail({
                to: member.user.email,
                subject: `Budget Alert (${threshold}% reached) · ${family.name}`,
                html: buildBudgetWarningEmailHtml({
                  familyName: family.name,
                  periodLabel: `${year}-${String(month).padStart(2, '0')}`,
                  thresholdPercent: threshold,
                  spent: progress.totalSpent,
                  limit: progress.totalLimit,
                  budgetsUrl: `${frontendUrl}/budgets`,
                }),
                eventType: 'BUDGET_THRESHOLD',
                userId: member.userId,
                familyGroupId: budget.familyGroupId,
                idempotencyKey: `budget-email:${budget.id}:${threshold}:${member.userId}`,
              });
            }
          }
        }
      }

      this.recordStatus('budgetThresholds', 'SUCCESS', `Evaluated ${budgets.length} budgets`);
    } catch (error) {
      this.recordStatus('budgetThresholds', 'ERROR', String(error));
    }
  }

  @Cron('0 30 0 1 * *', { timeZone: 'Asia/Kolkata' })
  async runMonthlyReports(): Promise<void> {
    if (!this.familyRepo || !this.memberRepo) return;

    try {
      const now = new Date();
      const prevMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

      const families = await this.familyRepo.find({
        where: { status: FamilyGroupStatus.ACTIVE, deletedAt: IsNull() },
      });

      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

      for (const family of families) {
        const { summary } = await this.reportsService.generateAndSaveMonthlyReport(
          family.id,
          prevYear,
          prevMonth,
          null,
        );

        const members = await this.memberRepo.find({
          where: { familyGroupId: family.id, status: FamilyMemberStatus.ACTIVE },
          relations: { user: true },
        });

        const periodLabel = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
        for (const member of members) {
          if (!member.user || member.user.deletedAt) continue;
          const pref = await this.notificationsService.getOrCreatePreferences(member.userId, null);
          if (!pref.monthlyReportAlertsEnabled) continue;

          if (pref.pushEnabled) {
            await this.notificationsService.sendPushToUser({
              userId: member.userId,
              familyGroupId: family.id,
              title: `${family.name} Monthly Report Ready`,
              body: `Report for ${periodLabel} is ready. Total spent: ₹${summary.totalExpenses}.`,
              clickUrl: `${frontendUrl}/reports`,
              eventType: 'MONTHLY_REPORT',
              idempotencyKey: `monthly-push:${family.id}:${periodLabel}:${member.userId}`,
            });
          }

          if (pref.emailEnabled) {
            await this.emailService.sendEmail({
              to: member.user.email,
              subject: `${family.name} Monthly Report (${periodLabel})`,
              html: buildMonthlyReportEmailHtml({
                familyName: family.name,
                periodLabel,
                totalExpenses: summary.totalExpenses,
                totalIncome: summary.totalIncome,
                paidSummary: summary.paidByMember.map((p) => ({
                  name: p.name,
                  amount: p.amount,
                })),
                spentSummary: summary.spentByMember.map((s) => ({
                  name: s.name,
                  amount: s.amount,
                })),
                categorySummary: summary.categoryBreakdown.map((c) => ({
                  name: c.name,
                  amount: c.amount,
                })),
                reportUrl: `${frontendUrl}/reports`,
              }),
              eventType: 'MONTHLY_REPORT',
              userId: member.userId,
              familyGroupId: family.id,
              idempotencyKey: `monthly-email:${family.id}:${periodLabel}:${member.userId}`,
            });
          }
        }
      }

      this.recordStatus('monthlyReports', 'SUCCESS', `Generated reports for ${families.length} families`);
    } catch (error) {
      this.recordStatus('monthlyReports', 'ERROR', String(error));
    }
  }

  @Cron('0 0 3 * * *')
  async runCleanup(): Promise<void> {
    if (!this.inviteRepo || !this.refreshTokenRepo) return;

    try {
      const now = new Date();
      await this.inviteRepo.update(
        { status: InvitationStatus.PENDING, expiresAt: LessThan(now) },
        { status: InvitationStatus.EXPIRED },
      );

      await this.refreshTokenRepo.delete({
        expiresAt: LessThan(now),
      });

      this.recordStatus('cleanupExpired', 'SUCCESS', 'Expired invitations & tokens cleaned');
    } catch (error) {
      this.recordStatus('cleanupExpired', 'ERROR', String(error));
    }
  }

  private recordStatus(key: string, status: 'SUCCESS' | 'ERROR', summary: string) {
    const prev = this.jobStatuses.get(key);
    this.jobStatuses.set(key, {
      name: prev?.name ?? key,
      lastRunAt: new Date().toISOString(),
      lastStatus: status,
      lastSummary: summary,
    });
  }

  private getLocalWeekdayAndTime(timezone: string): { weekday: number; timeHHMM: string } {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone || 'Asia/Kolkata',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);

      const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
      const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
      const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
      const weekdayMap: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
      };

      return {
        weekday: weekdayMap[weekdayStr] ?? 0,
        timeHHMM: `${hour}:${minute}`,
      };
    } catch {
      const d = new Date();
      return {
        weekday: d.getDay(),
        timeHHMM: d.toISOString().slice(11, 16),
      };
    }
  }
}
