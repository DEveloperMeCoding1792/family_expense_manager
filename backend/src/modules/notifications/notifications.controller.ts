import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { NotificationsService } from './notifications.service.js';

export class UpdateNotificationPreferencesDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  familyGroupId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  dailyReminderEnabled?: boolean;

  @ApiPropertyOptional({ example: '21:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  reminderTime?: string;

  @ApiPropertyOptional({ type: [Number], example: [0, 1, 2, 3, 4, 5, 6] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  reminderDays?: number[];

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  budgetAlertsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  monthlyReportAlertsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  familyActivityAlertsEnabled?: boolean;
}

export class RegisterPushSubscriptionDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(512)
  fcmToken: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  platform?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check whether Push (FCM) and Email (Resend) providers are configured' })
  getStatus() {
    return this.notificationsService.getProviderStatus();
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification preferences for the current user' })
  getPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Query('familyGroupId') familyGroupId?: string,
  ) {
    return this.notificationsService.getOrCreatePreferences(user.id, familyGroupId);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update notification preferences' })
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationsService.updatePreferences(user.id, dto);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List active push notification devices for this user' })
  listSubscriptions(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.listSubscriptions(user.id);
  }

  @Post('subscriptions')
  @ApiOperation({ summary: 'Register or refresh a browser FCM push subscription token' })
  registerSubscription(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterPushSubscriptionDto,
  ) {
    return this.notificationsService.registerSubscription(user.id, dto);
  }

  @Delete('subscriptions/:subscriptionId')
  @ApiOperation({ summary: 'Revoke a push notification subscription device' })
  revokeSubscription(
    @CurrentUser() user: AuthenticatedUser,
    @Param('subscriptionId') subscriptionId: string,
  ) {
    return this.notificationsService.revokeSubscription(user.id, subscriptionId);
  }

  @Post('daily-status/no-expense')
  @ApiOperation({ summary: 'Mark today as having no expenses to skip today reminder' })
  markNoExpense(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markNoExpenseToday(user.id);
  }

  @Post('daily-status/snooze')
  @ApiOperation({ summary: 'Snooze daily expense reminder' })
  snooze(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.snoozeDailyReminder(user.id, 120);
  }

  @Post('test-push')
  @ApiOperation({ summary: 'Send a real test push notification via Firebase Cloud Messaging' })
  sendTestPush(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.sendTestPush(user);
  }

  @Post('test-email')
  @ApiOperation({ summary: 'Send a real test email notification via Resend' })
  sendTestEmail(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.sendTestEmail(user);
  }

  @Get('history')
  @ApiOperation({ summary: 'List notification delivery history for current user' })
  listHistory(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.listHistory(user.id);
  }
}
