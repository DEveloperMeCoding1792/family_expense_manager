import { ConfigService } from '@nestjs/config';
import { NotificationDeliveryStatus } from '../../database/enums/database.enums.js';
import { EmailService } from '../email/email.service.js';
import { NotificationsService } from './notifications.service.js';

describe('EmailService & NotificationsService (Failure & Idempotency)', () => {
  it('explicitly fails and logs FAILED when Resend credentials are missing (no fake success)', async () => {
    const createMock = vi.fn((x: unknown) => x);
    const saveMock = vi.fn((x: unknown) => Promise.resolve(x));
    const logRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: createMock,
      save: saveMock,
    };

    const config = { get: () => '' } as unknown as ConfigService;
    const emailService = new EmailService(config, logRepo as never);

    const result = await emailService.sendEmail({
      to: 'sahil@example.com',
      subject: 'Test',
      html: '<p>Hello</p>',
      eventType: 'TEST_EMAIL',
    });

    expect(result.sent).toBe(false);
    expect(result.error).toContain('Resend is not configured');
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: NotificationDeliveryStatus.FAILED }),
    );
  });

  it('skips duplicate email delivery when idempotencyKey already succeeded', async () => {
    const logRepo = {
      findOne: vi.fn().mockResolvedValue({
        status: NotificationDeliveryStatus.SENT,
        providerMessageId: 'resend-msg-123',
      }),
    };

    const config = { get: () => '' } as unknown as ConfigService;
    const emailService = new EmailService(config, logRepo as never);

    const result = await emailService.sendEmail({
      to: 'sahil@example.com',
      subject: 'Monthly Report',
      html: '<p>Report</p>',
      eventType: 'MONTHLY_REPORT',
      idempotencyKey: 'monthly-email:fam-1:2026-11:user-1',
    });

    expect(result.sent).toBe(true);
    expect(result.skipped).toBe(true);
    expect(result.providerMessageId).toBe('resend-msg-123');
  });

  it('explicitly returns error when Firebase push credentials are missing', async () => {
    const config = { get: () => '' } as unknown as ConfigService;
    const emailService = new EmailService(config);
    const notifications = new NotificationsService(config, emailService);

    const res = await notifications.sendPushToUser({
      userId: 'user-1',
      title: 'Test',
      body: 'Body',
      eventType: 'TEST_PUSH',
    });

    expect(res.sentCount).toBe(0);
    expect(res.failedCount).toBe(1);
    expect(res.error).toContain('Firebase Cloud Messaging is not configured');
  });
});
