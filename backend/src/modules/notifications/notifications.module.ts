import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { NotificationSubscriptionEntity } from '../../database/entities/notification-subscription.entity.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Global()
@Module({
  imports: hasDatabaseUrl
    ? [
        TypeOrmModule.forFeature([
          NotificationPreferenceEntity,
          NotificationSubscriptionEntity,
          NotificationLogEntity,
        ]),
      ]
    : [],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
