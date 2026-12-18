import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import { EmailService } from './email.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Global()
@Module({
  imports: hasDatabaseUrl ? [TypeOrmModule.forFeature([NotificationLogEntity])] : [],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
