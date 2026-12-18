import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Resend } from 'resend';
import type { Repository } from 'typeorm';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
} from '../../database/enums/database.enums.js';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  eventType: string;
  userId?: string | null;
  familyGroupId?: string | null;
  idempotencyKey?: string;
}

export interface EmailDeliveryResult {
  sent: boolean;
  skipped?: boolean;
  providerMessageId?: string;
  error?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly fromAddress: string;

  constructor(
    private readonly configService: ConfigService,
    @Optional()
    @InjectRepository(NotificationLogEntity)
    private readonly logRepo?: Repository<NotificationLogEntity>,
  ) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY')?.trim();
    this.fromAddress =
      this.configService.get<string>('EMAIL_FROM')?.trim() ||
      'Family Expense Manager <onboarding@resend.dev>';
    this.resend = apiKey ? new Resend(apiKey) : null;
  }

  isConfigured(): boolean {
    return this.resend !== null;
  }

  async sendEmail(input: SendEmailInput): Promise<EmailDeliveryResult> {
    if (input.idempotencyKey && this.logRepo) {
      const existing = await this.logRepo.findOne({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing && existing.status === NotificationDeliveryStatus.SENT) {
        return {
          sent: true,
          skipped: true,
          providerMessageId: existing.providerMessageId ?? undefined,
        };
      }
    }

    if (!this.resend) {
      const message =
        'Resend is not configured. Set RESEND_API_KEY and EMAIL_FROM in backend/.env.';
      await this.recordLog({
        input,
        status: NotificationDeliveryStatus.FAILED,
        failureReason: message,
      });
      return { sent: false, error: message };
    }

    const maxAttempts = 2;
    let lastError = 'Unknown Resend error';

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await this.resend.emails.send(
          {
            from: this.fromAddress,
            to: input.to,
            subject: input.subject,
            html: input.html,
          },
          input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
        );

        if (result.error) {
          lastError = result.error.message || 'Resend rejected email';
          this.logger.warn(`Resend attempt ${attempt} failed for ${input.to}: ${lastError}`);
          continue;
        }

        const messageId = result.data?.id ?? null;
        await this.recordLog({
          input,
          status: NotificationDeliveryStatus.SENT,
          providerMessageId: messageId,
          deliveredAt: new Date(),
        });

        return {
          sent: true,
          providerMessageId: messageId ?? undefined,
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Resend attempt ${attempt} threw for ${input.to}: ${lastError}`);
      }
    }

    await this.recordLog({
      input,
      status: NotificationDeliveryStatus.FAILED,
      failureReason: lastError,
    });

    return { sent: false, error: lastError };
  }

  private async recordLog(params: {
    input: SendEmailInput;
    status: NotificationDeliveryStatus;
    providerMessageId?: string | null;
    failureReason?: string | null;
    deliveredAt?: Date | null;
  }): Promise<void> {
    if (!this.logRepo) {
      return;
    }

    try {
      const existing = params.input.idempotencyKey
        ? await this.logRepo.findOne({
            where: { idempotencyKey: params.input.idempotencyKey },
          })
        : null;

      if (existing) {
        existing.status = params.status;
        existing.providerMessageId = params.providerMessageId ?? existing.providerMessageId;
        existing.failureReason = params.failureReason ?? null;
        existing.deliveredAt = params.deliveredAt ?? existing.deliveredAt;
        await this.logRepo.save(existing);
        return;
      }

      const log = this.logRepo.create({
        userId: params.input.userId ?? null,
        familyGroupId: params.input.familyGroupId ?? null,
        recipient: params.input.to,
        eventType: params.input.eventType,
        channel: NotificationChannel.EMAIL,
        status: params.status,
        idempotencyKey: params.input.idempotencyKey ?? null,
        providerMessageId: params.providerMessageId ?? null,
        failureReason: params.failureReason ?? null,
        deliveredAt: params.deliveredAt ?? null,
      });

      await this.logRepo.save(log);
    } catch (error) {
      this.logger.error('Failed to persist email notification log', error);
    }
  }
}
