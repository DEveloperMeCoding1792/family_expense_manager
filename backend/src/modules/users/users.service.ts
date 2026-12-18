import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, IsNull, type Repository } from 'typeorm';
import { RefreshTokenEntity } from '../../database/entities/refresh-token.entity.js';
import { UserEntity } from '../../database/entities/user.entity.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly auditService: AuditService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(UserEntity)
    private readonly userRepo?: Repository<UserEntity>,
    @Optional()
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokenRepo?: Repository<RefreshTokenEntity>,
  ) {}

  async getMe(userId: string) {
    const userRepo = this.requireUserRepo();
    const user = await userRepo.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      timezone: user.timezone,
      avatarUrl: user.avatarUrl,
      emailVerified: Boolean(user.emailVerifiedAt),
      hasPassword: Boolean(user.passwordHash),
      hasGoogleLinked: Boolean(user.googleSub),
      isPlatformAdmin: user.isPlatformAdmin,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  async updateProfile(
    userId: string,
    updates: { fullName?: string; phone?: string | null; timezone?: string },
  ) {
    const userRepo = this.requireUserRepo();
    const user = await userRepo.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (updates.fullName !== undefined) {
      user.fullName = updates.fullName.trim();
    }
    if (updates.phone !== undefined) {
      user.phone = updates.phone ? updates.phone.trim() : null;
    }
    if (updates.timezone !== undefined) {
      user.timezone = updates.timezone.trim();
    }

    await userRepo.save(user);
    return this.getMe(userId);
  }

  async changePassword(userId: string, currentPassword: string | undefined, newPassword: string) {
    const userRepo = this.requireUserRepo();
    const user = await userRepo.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        throw new BadRequestException('Current password is required');
      }
      const matches = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!matches) {
        throw new BadRequestException('Current password is incorrect');
      }
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await userRepo.save(user);

    await this.auditService.log({
      actorUserId: userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'user',
      entityId: userId,
    });

    return { updated: true };
  }

  async listSessions(userId: string) {
    if (!this.refreshTokenRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const tokens = await this.refreshTokenRepo.find({
      where: { userId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    const now = new Date();
    return tokens
      .filter((token) => token.expiresAt > now)
      .map((token) => ({
        id: token.id,
        userAgent: token.userAgent,
        ipAddress: token.ipAddress,
        createdAt: token.createdAt,
        expiresAt: token.expiresAt,
      }));
  }

  async revokeSession(userId: string, sessionId: string) {
    if (!this.refreshTokenRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const result = await this.refreshTokenRepo.update(
      { id: sessionId, userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    if (!result.affected) {
      throw new NotFoundException('Active session not found');
    }

    return { revoked: true };
  }

  async deleteAccount(userId: string) {
    if (!this.dataSource) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    await this.dataSource.transaction(async (manager) => {
      const txUserRepo = manager.getRepository(UserEntity);
      const txTokenRepo = manager.getRepository(RefreshTokenEntity);

      const user = await txUserRepo.findOne({ where: { id: userId, deletedAt: IsNull() } });
      if (!user) {
        throw new NotFoundException('User not found');
      }

      user.isActive = false;
      user.email = `deleted+${user.id}@deleted.local`;
      user.fullName = 'Deleted User';
      user.phone = null;
      user.googleSub = null;
      user.avatarUrl = null;
      user.passwordHash = null;
      user.deletedAt = new Date();
      await txUserRepo.save(user);

      await txTokenRepo.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });

      await this.auditService.log({
        actorUserId: userId,
        action: 'ACCOUNT_DELETED',
        entityType: 'user',
        entityId: userId,
        manager,
      });
    });

    return { deleted: true };
  }

  private requireUserRepo(): Repository<UserEntity> {
    if (!this.userRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return this.userRepo;
  }
}
