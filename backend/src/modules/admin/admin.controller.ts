import { Controller, Get, Optional, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { MonthlyReportEntity } from '../../database/entities/monthly-report.entity.js';
import { NotificationLogEntity } from '../../database/entities/notification-log.entity.js';
import { TransactionEntity } from '../../database/entities/transaction.entity.js';
import { UserEntity } from '../../database/entities/user.entity.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
} from '../../database/enums/database.enums.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { SchedulerService } from '../scheduler/scheduler.service.js';

@ApiTags('Platform Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly schedulerService: SchedulerService,
    private readonly notificationsService: NotificationsService,
    @Optional()
    @InjectRepository(UserEntity)
    private readonly userRepo?: Repository<UserEntity>,
    @Optional()
    @InjectRepository(FamilyGroupEntity)
    private readonly familyRepo?: Repository<FamilyGroupEntity>,
    @Optional()
    @InjectRepository(TransactionEntity)
    private readonly txRepo?: Repository<TransactionEntity>,
    @Optional()
    @InjectRepository(MonthlyReportEntity)
    private readonly reportRepo?: Repository<MonthlyReportEntity>,
    @Optional()
    @InjectRepository(NotificationLogEntity)
    private readonly logRepo?: Repository<NotificationLogEntity>,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform-wide statistics, health, and scheduler status' })
  async getOverview() {
    if (!this.userRepo || !this.familyRepo || !this.txRepo || !this.reportRepo || !this.logRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const [
      userCount,
      familyCount,
      transactionCount,
      reportCount,
      sentEmailCount,
      failedEmailCount,
      sentPushCount,
      failedPushCount,
      recentFailedEmails,
      recentFailedPushes,
      families,
      users,
      reports,
    ] = await Promise.all([
      this.userRepo.count({ where: { deletedAt: IsNull() } }),
      this.familyRepo.count({ where: { deletedAt: IsNull() } }),
      this.txRepo.count({ where: { deletedAt: IsNull() } }),
      this.reportRepo.count(),
      this.logRepo.count({
        where: { channel: NotificationChannel.EMAIL, status: NotificationDeliveryStatus.SENT },
      }),
      this.logRepo.count({
        where: { channel: NotificationChannel.EMAIL, status: NotificationDeliveryStatus.FAILED },
      }),
      this.logRepo.count({
        where: { channel: NotificationChannel.PUSH, status: NotificationDeliveryStatus.SENT },
      }),
      this.logRepo.count({
        where: { channel: NotificationChannel.PUSH, status: NotificationDeliveryStatus.FAILED },
      }),
      this.logRepo.find({
        where: { channel: NotificationChannel.EMAIL, status: NotificationDeliveryStatus.FAILED },
        order: { createdAt: 'DESC' },
        take: 20,
      }),
      this.logRepo.find({
        where: { channel: NotificationChannel.PUSH, status: NotificationDeliveryStatus.FAILED },
        order: { createdAt: 'DESC' },
        take: 20,
      }),
      this.familyRepo.find({
        where: { deletedAt: IsNull() },
        order: { createdAt: 'DESC' },
        take: 50,
      }),
      this.userRepo.find({
        where: { deletedAt: IsNull() },
        select: {
          id: true,
          fullName: true,
          email: true,
          isPlatformAdmin: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
        order: { createdAt: 'DESC' },
        take: 50,
      }),
      this.reportRepo.find({
        relations: { familyGroup: true },
        order: { generatedAt: 'DESC' },
        take: 30,
      }),
    ]);

    return {
      stats: {
        users: userCount,
        families: familyCount,
        transactions: transactionCount,
        monthlyReports: reportCount,
        notifications: {
          sentEmails: sentEmailCount,
          failedEmails: failedEmailCount,
          sentPushes: sentPushCount,
          failedPushes: failedPushCount,
        },
      },
      providers: this.notificationsService.getProviderStatus(),
      schedulerJobs: this.schedulerService.getJobStatuses(),
      recentFailedEmails,
      recentFailedPushes,
      families,
      users,
      reports: reports.map((r) => ({
        id: r.id,
        familyName: r.familyGroup?.name ?? r.familyGroupId,
        year: r.year,
        month: r.month,
        totalExpenses: r.totalExpenses,
        needsRegeneration: r.needsRegeneration,
        generatedAt: r.generatedAt,
      })),
    };
  }
}
