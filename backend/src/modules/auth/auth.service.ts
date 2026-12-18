import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, IsNull, type Repository } from 'typeorm';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { RefreshTokenEntity } from '../../database/entities/refresh-token.entity.js';
import { UserEntity } from '../../database/entities/user.entity.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailService } from '../email/email.service.js';
import {
  buildPasswordResetHtml,
  buildVerifyEmailHtml,
  buildWelcomeEmailHtml,
} from '../email/email.templates.js';
import type {
  ForgotPasswordDto,
  GoogleLoginDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto.js';

export interface AuthSessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    timezone: string;
    avatarUrl: string | null;
    emailVerified: boolean;
    isPlatformAdmin: boolean;
    hasGoogleLinked: boolean;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient: OAuth2Client | null;
  private readonly googleClientId: string | null;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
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
  ) {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim() || null;
    this.googleClientId = clientId;
    this.googleClient = clientId ? new OAuth2Client(clientId) : null;
  }

  getPublicAuthConfig() {
    return {
      googleSignInEnabled: Boolean(this.googleClientId),
      googleClientId: this.googleClientId,
    };
  }

  async loginWithGoogle(
    dto: GoogleLoginDto,
    meta: AuthSessionMetadata,
  ): Promise<AuthTokenResponse> {
    if (!this.googleClient || !this.googleClientId) {
      throw new ServiceUnavailableException(
        'Google Sign-In is not configured on the backend. Set GOOGLE_CLIENT_ID in backend/.env.',
      );
    }

    const { userRepo, dataSource } = this.requireDatabase();

    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: dto.idToken,
        audience: this.googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Invalid or expired Google sign-in token');
    }

    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException('Google account must have a verified email address');
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const googleSub = payload.sub;
    const displayName = payload.name?.trim() || normalizedEmail.split('@')[0];
    const avatarUrl = payload.picture ?? null;

    let user = await userRepo.findOne({
      where: [{ googleSub }, { email: normalizedEmail }],
      withDeleted: false,
    });

    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = await dataSource.transaction(async (manager) => {
        const txUserRepo = manager.getRepository(UserEntity);
        const txPrefRepo = manager.getRepository(NotificationPreferenceEntity);

        const created = await txUserRepo.save(
          txUserRepo.create({
            fullName: displayName,
            email: normalizedEmail,
            passwordHash: null,
            googleSub,
            avatarUrl,
            timezone: 'Asia/Kolkata',
            emailVerifiedAt: new Date(),
            isPlatformAdmin: this.shouldPromotePlatformAdmin(normalizedEmail),
            isActive: true,
            lastLoginAt: new Date(),
          }),
        );

        await txPrefRepo.save(
          txPrefRepo.create({
            userId: created.id,
            familyGroupId: null,
            timezone: created.timezone,
          }),
        );

        await this.auditService.log({
          actorUserId: created.id,
          action: 'USER_REGISTERED_GOOGLE',
          entityType: 'user',
          entityId: created.id,
          manager,
        });

        return created;
      });
    } else {
      if (!user.isActive || user.deletedAt) {
        throw new UnauthorizedException('Account is inactive or deleted');
      }

      user.googleSub = user.googleSub ?? googleSub;
      user.avatarUrl = avatarUrl ?? user.avatarUrl;
      user.emailVerifiedAt = user.emailVerifiedAt ?? new Date();
      user.lastLoginAt = new Date();
      if (this.shouldPromotePlatformAdmin(normalizedEmail)) {
        user.isPlatformAdmin = true;
      }
      user = await userRepo.save(user);
    }

    if (isNewUser) {
      void this.sendWelcomeEmailSafe(user);
    }

    return this.issueTokens(user, meta);
  }

  async register(dto: RegisterDto, meta: AuthSessionMetadata): Promise<AuthTokenResponse> {
    const { userRepo, dataSource } = this.requireDatabase();
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existing = await userRepo.findOne({
      where: { email: normalizedEmail },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const rawVerifyToken = randomBytes(32).toString('hex');
    const verifyTokenHash = this.sha256(rawVerifyToken);
    const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await dataSource.transaction(async (manager) => {
      const txUserRepo = manager.getRepository(UserEntity);
      const txPrefRepo = manager.getRepository(NotificationPreferenceEntity);

      const created = await txUserRepo.save(
        txUserRepo.create({
          fullName: dto.fullName.trim(),
          email: normalizedEmail,
          passwordHash,
          timezone: dto.timezone?.trim() || 'Asia/Kolkata',
          emailVerificationTokenHash: verifyTokenHash,
          emailVerificationExpiresAt: verifyExpiresAt,
          isPlatformAdmin: this.shouldPromotePlatformAdmin(normalizedEmail),
          isActive: true,
          lastLoginAt: new Date(),
        }),
      );

      await txPrefRepo.save(
        txPrefRepo.create({
          userId: created.id,
          familyGroupId: null,
          timezone: created.timezone,
        }),
      );

      await this.auditService.log({
        actorUserId: created.id,
        action: 'USER_REGISTERED',
        entityType: 'user',
        entityId: created.id,
        manager,
      });

      return created;
    });

    void this.sendVerificationEmailSafe(user, rawVerifyToken);
    void this.sendWelcomeEmailSafe(user);

    return this.issueTokens(user, meta);
  }

  async login(dto: LoginDto, meta: AuthSessionMetadata): Promise<AuthTokenResponse> {
    const { userRepo } = this.requireDatabase();
    const normalizedEmail = dto.email.trim().toLowerCase();

    const user = await userRepo.findOne({
      where: { email: normalizedEmail, deletedAt: IsNull() },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'This account uses Google Sign-In. Please click "Continue with Google".',
      );
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    user.lastLoginAt = new Date();
    await userRepo.save(user);

    return this.issueTokens(user, meta);
  }

  async refresh(refreshToken: string, meta: AuthSessionMetadata): Promise<AuthTokenResponse> {
    const { userRepo, refreshTokenRepo, dataSource } = this.requireDatabase();

    let decoded: { sub?: string; jti?: string; type?: string };
    try {
      decoded = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh' || !decoded.sub) {
      throw new UnauthorizedException('Invalid refresh token payload');
    }

    const tokenHash = this.sha256(refreshToken);
    const storedToken = await refreshTokenRepo.findOne({
      where: { tokenHash },
    });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
      if (storedToken?.revokedAt) {
        await refreshTokenRepo.update(
          { userId: storedToken.userId, revokedAt: IsNull() },
          { revokedAt: new Date() },
        );
      }
      throw new UnauthorizedException('Refresh token is revoked or expired');
    }

    const user = await userRepo.findOne({
      where: { id: decoded.sub, isActive: true, deletedAt: IsNull() },
    });

    if (!user) {
      throw new UnauthorizedException('Account is inactive or deleted');
    }

    return dataSource.transaction(async (manager) => {
      const txTokenRepo = manager.getRepository(RefreshTokenEntity);
      const issued = await this.issueTokens(user, meta, txTokenRepo);

      const newHash = this.sha256(issued.refreshToken);
      const newRecord = await txTokenRepo.findOne({ where: { tokenHash: newHash } });

      storedToken.revokedAt = new Date();
      storedToken.replacedByTokenId = newRecord?.id ?? null;
      await txTokenRepo.save(storedToken);

      return issued;
    });
  }

  async logout(userId: string, refreshToken?: string): Promise<{ success: boolean }> {
    const { refreshTokenRepo } = this.requireDatabase();

    if (refreshToken) {
      const tokenHash = this.sha256(refreshToken);
      await refreshTokenRepo.update(
        { userId, tokenHash, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    } else {
      await refreshTokenRepo.update(
        { userId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    }

    return { success: true };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ verified: boolean }> {
    const { userRepo } = this.requireDatabase();
    const tokenHash = this.sha256(dto.token);

    const user = await userRepo.findOne({
      where: { emailVerificationTokenHash: tokenHash, deletedAt: IsNull() },
    });

    if (
      !user ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt <= new Date()
    ) {
      throw new BadRequestException('Verification token is invalid or expired');
    }

    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await userRepo.save(user);

    return { verified: true };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const { userRepo } = this.requireDatabase();
    const normalizedEmail = dto.email.trim().toLowerCase();

    const user = await userRepo.findOne({
      where: { email: normalizedEmail, isActive: true, deletedAt: IsNull() },
    });

    if (user) {
      const rawToken = randomBytes(32).toString('hex');
      user.passwordResetTokenHash = this.sha256(rawToken);
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await userRepo.save(user);

      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
      const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

      void this.emailService.sendEmail({
        to: user.email,
        subject: 'Reset your Family Expense Manager password',
        html: buildPasswordResetHtml(user.fullName, resetUrl),
        eventType: 'PASSWORD_RESET',
        userId: user.id,
      });
    }

    return {
      message: 'If an account matches that email, a password reset link has been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ reset: boolean }> {
    const { userRepo, dataSource } = this.requireDatabase();
    const tokenHash = this.sha256(dto.token);

    const user = await userRepo.findOne({
      where: { passwordResetTokenHash: tokenHash, deletedAt: IsNull() },
    });

    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt <= new Date()) {
      throw new BadRequestException('Password reset token is invalid or expired');
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, 12);

    await dataSource.transaction(async (manager) => {
      const txUserRepo = manager.getRepository(UserEntity);
      const txTokenRepo = manager.getRepository(RefreshTokenEntity);

      user.passwordHash = newPasswordHash;
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      await txUserRepo.save(user);

      await txTokenRepo.update(
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );

      await this.auditService.log({
        actorUserId: user.id,
        action: 'PASSWORD_RESET',
        entityType: 'user',
        entityId: user.id,
        manager,
      });
    });

    return { reset: true };
  }

  private async issueTokens(
    user: UserEntity,
    meta: AuthSessionMetadata,
    repoOverride?: Repository<RefreshTokenEntity>,
  ): Promise<AuthTokenResponse> {
    const refreshTokenRepo = repoOverride ?? this.requireDatabase().refreshTokenRepo;
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m';
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '30d';

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, type: 'access' },
      {
        secret: this.getAccessSecret(),
        expiresIn: accessExpiresIn as never,
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, jti: randomBytes(16).toString('hex'), type: 'refresh' },
      {
        secret: this.getRefreshSecret(),
        expiresIn: refreshExpiresIn as never,
      },
    );

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await refreshTokenRepo.save(
      refreshTokenRepo.create({
        userId: user.id,
        tokenHash: this.sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 500) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        expiresAt,
      }),
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        timezone: user.timezone,
        avatarUrl: user.avatarUrl ?? null,
        emailVerified: Boolean(user.emailVerifiedAt),
        isPlatformAdmin: user.isPlatformAdmin,
        hasGoogleLinked: Boolean(user.googleSub),
      },
    };
  }

  private shouldPromotePlatformAdmin(email: string): boolean {
    const configured = this.configService.get<string>('PLATFORM_ADMIN_EMAILS') ?? '';
    const admins = configured
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    return admins.includes(email);
  }

  private getAccessSecret(): string {
    return (
      this.configService.get<string>('JWT_ACCESS_SECRET')?.trim() ||
      'dev-insecure-access-secret-change-in-env'
    );
  }

  private getRefreshSecret(): string {
    return (
      this.configService.get<string>('JWT_REFRESH_SECRET')?.trim() ||
      'dev-insecure-refresh-secret-change-in-env'
    );
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private requireDatabase() {
    if (!this.dataSource || !this.userRepo || !this.refreshTokenRepo) {
      throw new ServiceUnavailableException('Database connection is not configured');
    }
    return {
      dataSource: this.dataSource,
      userRepo: this.userRepo,
      refreshTokenRepo: this.refreshTokenRepo,
    };
  }

  private async sendWelcomeEmailSafe(user: UserEntity): Promise<void> {
    try {
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
      await this.emailService.sendEmail({
        to: user.email,
        subject: 'Welcome to Family Expense Manager',
        html: buildWelcomeEmailHtml(user.fullName, frontendUrl),
        eventType: 'WELCOME',
        userId: user.id,
        idempotencyKey: `welcome:${user.id}`,
      });
    } catch (error) {
      this.logger.warn(`Welcome email skipped: ${String(error)}`);
    }
  }

  private async sendVerificationEmailSafe(user: UserEntity, token: string): Promise<void> {
    try {
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
      const verifyUrl = `${frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
      await this.emailService.sendEmail({
        to: user.email,
        subject: 'Verify your Family Expense Manager email',
        html: buildVerifyEmailHtml(user.fullName, verifyUrl),
        eventType: 'EMAIL_VERIFICATION',
        userId: user.id,
      });
    } catch (error) {
      this.logger.warn(`Verification email skipped: ${String(error)}`);
    }
  }
}
