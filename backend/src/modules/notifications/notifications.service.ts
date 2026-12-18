import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { type App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { IsNull, type Repository } from 'typeorm';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { NotificationSubscriptionEntity } from '../../database/entities/notification-subscription.entity.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
} from '../../database/enums/database.enums.js';
import { EmailService } from '../email/email.service.js';
import { buildDailyReminderEmailHtml } from '../email/email.templates.js';

export interface SendPushInput {
  userId: string;
  familyGroupId?: string | null;
  title: string;
  body: string;
  clickUrl?: string;
  eventType: string;
  idempotencyKey?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly firebaseApp: App | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    @Optional()
    @InjectRepository(NotificationPreferenceEntity)
    private readonly prefRepo?: Repository<NotificationPreferenceEntity>,
    @Optional()
    @InjectRepository(NotificationSubscriptionEntity)
    private readonly subRepo?: Repository<NotificationSubscriptionEntity>,
    @Optional()
    @InjectRepository(NotificationLogEntity)
    private readonly logRepo?: Repository<NotificationLogEntity>,
  ) {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID')?.trim();
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL')?.trim();
    const rawPrivateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY')?.trim();

    if (projectId && clientEmail && rawPrivateKey) {
      const cleanedKey = rawPrivateKey.trim().replace(/,\s*$/, '').replace(/^["']|["']$/g, '');
      const privateKey = cleanedKey.replace(/\\n/g, '\n');
      const existing = getApps().find((app) => app.name === 'fem-fcm');
      this.firebaseApp =
        existing ??
        initializeApp(
          {
            credential: cert({
              projectId,
              clientEmail,
              privateKey,
            }),
          },
          'fem-fcm',
        );
    }
  }

  getProviderStatus() {
    return {
      pushConfigured: this.firebaseApp !== null,
      emailConfigured: this.emailService.isConfigured(),
    };
  }

  async getOrCreatePreferences(userId: string, familyGroupId?: string | null) {
    if (!this.prefRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    let pref = await this.prefRepo.findOne({
      where: {
        userId,
        familyGroupId: familyGroupId ? familyGroupId : IsNull(),
      },
    });

    if (!pref) {
      pref = await this.prefRepo.save(
        this.prefRepo.create({
          userId,
          familyGroupId: familyGroupId ?? null,
        }),
      );
    }

    return pref;
  }

  async updatePreferences(
    userId: string,
    updates: {
      familyGroupId?: string | null;
      pushEnabled?: boolean;
      emailEnabled?: boolean;
      dailyReminderEnabled?: boolean;
      reminderTime?: string;
      reminderDays?: number[];
      timezone?: string;
      budgetAlertsEnabled?: boolean;
      monthlyReportAlertsEnabled?: boolean;
      familyActivityAlertsEnabled?: boolean;
    },
  ) {
    const pref = await this.getOrCreatePreferences(userId, updates.familyGroupId);
    if (!this.prefRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    if (updates.pushEnabled !== undefined) pref.pushEnabled = updates.pushEnabled;
    if (updates.emailEnabled !== undefined) pref.emailEnabled = updates.emailEnabled;
    if (updates.dailyReminderEnabled !== undefined) {
      pref.dailyReminderEnabled = updates.dailyReminderEnabled;
    }
    if (updates.reminderTime !== undefined) pref.reminderTime = updates.reminderTime;
    if (updates.reminderDays !== undefined) pref.reminderDays = updates.reminderDays;
    if (updates.timezone !== undefined) pref.timezone = updates.timezone.trim();
    if (updates.budgetAlertsEnabled !== undefined) {
      pref.budgetAlertsEnabled = updates.budgetAlertsEnabled;
    }
    if (updates.monthlyReportAlertsEnabled !== undefined) {
      pref.monthlyReportAlertsEnabled = updates.monthlyReportAlertsEnabled;
    }
    if (updates.familyActivityAlertsEnabled !== undefined) {
      pref.familyActivityAlertsEnabled = updates.familyActivityAlertsEnabled;
    }

    return this.prefRepo.save(pref);
  }

  async registerSubscription(
    userId: string,
    input: { fcmToken: string; deviceLabel?: string; platform?: string },
  ) {
    if (!this.subRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const token = input.fcmToken.trim();
    let sub = await this.subRepo.findOne({ where: { fcmToken: token } });

    if (sub) {
      sub.userId = userId;
      sub.isActive = true;
      sub.deviceLabel = input.deviceLabel?.trim() || sub.deviceLabel;
      sub.platform = input.platform?.trim() || sub.platform;
      sub.lastUsedAt = new Date();
    } else {
      sub = this.subRepo.create({
        userId,
        fcmToken: token,
        deviceLabel: input.deviceLabel?.trim() || 'Web Browser',
        platform: input.platform?.trim() || 'web',
        isActive: true,
        lastUsedAt: new Date(),
      });
    }

    return this.subRepo.save(sub);
  }

  async listSubscriptions(userId: string) {
    if (!this.subRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.subRepo.find({
      where: { userId, isActive: true },
      order: { updatedAt: 'DESC' },
    });
  }

  async revokeSubscription(userId: string, subscriptionId: string) {
    if (!this.subRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    await this.subRepo.update({ id: subscriptionId, userId }, { isActive: false });
    return { revoked: true };
  }

  async markNoExpenseToday(userId: string, dateStr?: string) {
    const pref = await this.getOrCreatePreferences(userId, null);
    if (!this.prefRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    pref.noExpenseReportedDate = dateStr || this.getCurrentDateInTimezone(pref.timezone);
    await this.prefRepo.save(pref);
    return { markedDate: pref.noExpenseReportedDate };
  }

  async snoozeDailyReminder(userId: string, minutes = 120) {
    const pref = await this.getOrCreatePreferences(userId, null);
    if (!this.prefRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const clamped = Math.min(Math.max(minutes, 15), 720);
    pref.snoozedUntil = new Date(Date.now() + clamped * 60 * 1000);
    await this.prefRepo.save(pref);
    return { snoozedUntil: pref.snoozedUntil };
  }

  async sendPushToUser(input: SendPushInput): Promise<{
    sentCount: number;
    failedCount: number;
    error?: string;
  }> {
    if (input.idempotencyKey && this.logRepo) {
      const existing = await this.logRepo.findOne({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing && existing.status === NotificationDeliveryStatus.SENT) {
        return { sentCount: 0, failedCount: 0 };
      }
    }

    if (!this.firebaseApp) {
      const message =
        'Firebase Cloud Messaging is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in backend/.env.';
      await this.recordPushLog({
        input,
        recipient: `user:${input.userId}`,
        status: NotificationDeliveryStatus.FAILED,
        failureReason: message,
      });
      return { sentCount: 0, failedCount: 1, error: message };
    }

    if (!this.subRepo) {
      return { sentCount: 0, failedCount: 1, error: 'Database unavailable' };
    }

    const subscriptions = await this.subRepo.find({
      where: { userId: input.userId, isActive: true },
    });

    if (subscriptions.length === 0) {
      const message = 'No active push notification devices registered for this user.';
      await this.recordPushLog({
        input,
        recipient: `user:${input.userId}`,
        status: NotificationDeliveryStatus.FAILED,
        failureReason: message,
      });
      return { sentCount: 0, failedCount: 1, error: message };
    }

    const messaging = getMessaging(this.firebaseApp);
    let sentCount = 0;
    let failedCount = 0;
    let lastError: string | undefined;

    for (const sub of subscriptions) {
      try {
        const messageId = await messaging.send({
          token: sub.fcmToken,
          notification: {
            title: input.title,
            body: input.body,
          },
          webpush: {
            fcmOptions: {
              link: input.clickUrl || '/dashboard',
            },
          },
          data: {
            clickUrl: input.clickUrl || '/dashboard',
            eventType: input.eventType,
          },
        });

        sentCount += 1;
        sub.lastUsedAt = new Date();
        await this.subRepo.save(sub);

        await this.recordPushLog({
          input,
          recipient: sub.deviceLabel || sub.id,
          status: NotificationDeliveryStatus.SENT,
          providerMessageId: messageId,
          deliveredAt: new Date(),
        });
      } catch (error) {
        failedCount += 1;
        const msg = error instanceof Error ? error.message : String(error);
        lastError = msg;

        if (
          msg.includes('registration-token-not-registered') ||
          msg.includes('invalid-registration-token')
        ) {
          sub.isActive = false;
          await this.subRepo.save(sub);
        }

        await this.recordPushLog({
          input,
          recipient: sub.deviceLabel || sub.id,
          status: NotificationDeliveryStatus.FAILED,
          failureReason: msg,
        });
      }
    }

    return { sentCount, failedCount, ...(sentCount === 0 && lastError ? { error: lastError } : {}) };
  }

  async sendTestPush(user: AuthenticatedUser) {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    return this.sendPushToUser({
      userId: user.id,
      title: 'Test Push · Family Expense Manager',
      body: `Hello ${user.fullName}, browser push notifications are working on this device!`,
      clickUrl: `${frontendUrl}/notifications`,
      eventType: 'TEST_PUSH',
    });
  }

  async sendTestEmail(user: AuthenticatedUser) {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    return this.emailService.sendEmail({
      to: user.email,
      subject: 'Test Email · Family Expense Manager',
      html: buildDailyReminderEmailHtml(user.fullName, `${frontendUrl}/transactions/new`),
      eventType: 'TEST_EMAIL',
      userId: user.id,
    });
  }

  async listHistory(userId: string, limit = 50) {
    if (!this.logRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.logRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  getCurrentDateInTimezone(timezone: string): string {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      return formatter.format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  private async recordPushLog(params: {
    input: SendPushInput;
    recipient: string;
    status: NotificationDeliveryStatus;
    providerMessageId?: string | null;
    failureReason?: string | null;
    deliveredAt?: Date | null;
  }) {
    if (!this.logRepo) {
      return;
    }

    try {
      await this.logRepo.save(
        this.logRepo.create({
          userId: params.input.userId,
          familyGroupId: params.input.familyGroupId ?? null,
          recipient: params.recipient,
          eventType: params.input.eventType,
          channel: NotificationChannel.PUSH,
          status: params.status,
          idempotencyKey:
            params.input.idempotencyKey && params.status === NotificationDeliveryStatus.SENT
              ? params.input.idempotencyKey
              : null,
          providerMessageId: params.providerMessageId ?? null,
          failureReason: params.failureReason ?? null,
          deliveredAt: params.deliveredAt ?? null,
        }),
      );
    } catch (error) {
      this.logger.warn(`Failed to save push notification log: ${String(error)}`);
    }
  }
}
