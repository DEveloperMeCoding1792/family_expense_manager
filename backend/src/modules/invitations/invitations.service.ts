import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, type Repository } from 'typeorm';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyInvitationEntity } from '../../database/entities/family-invitation.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import {
  FamilyMemberRole,
  FamilyMemberStatus,
  InvitationStatus,
} from '../../database/enums/database.enums.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailService } from '../email/email.service.js';
import { buildInvitationEmailHtml } from '../email/email.templates.js';

export interface CreateInvitationInput {
  email?: string;
  role?: FamilyMemberRole;
  expiresInDays?: number;
}

@Injectable()
export class InvitationsService {
  constructor(
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
    @Optional()
    @InjectRepository(FamilyInvitationEntity)
    private readonly inviteRepo?: Repository<FamilyInvitationEntity>,
    @Optional()
    @InjectRepository(FamilyGroupEntity)
    private readonly familyRepo?: Repository<FamilyGroupEntity>,
  ) {}

  async createInvitation(
    familyGroupId: string,
    actor: AuthenticatedUser,
    input: CreateInvitationInput,
  ) {
    if (!this.inviteRepo || !this.familyRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const family = await this.familyRepo.findOne({ where: { id: familyGroupId } });
    if (!family) {
      throw new NotFoundException('Family group not found');
    }

    const rawToken = randomBytes(24).toString('hex');
    const tokenHash = this.sha256(rawToken);
    const inviteCode = this.generateInviteCode();
    const days = Math.min(Math.max(input.expiresInDays ?? 7, 1), 30);
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const normalizedEmail = input.email?.trim().toLowerCase() || null;

    const invitation = await this.inviteRepo.save(
      this.inviteRepo.create({
        familyGroupId,
        invitedByUserId: actor.id,
        email: normalizedEmail,
        role: input.role ?? FamilyMemberRole.MEMBER,
        tokenHash,
        inviteCode,
        status: InvitationStatus.PENDING,
        expiresAt,
      }),
    );

    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const inviteUrl = `${frontendUrl}/invite?token=${encodeURIComponent(rawToken)}`;

    let emailDelivery: { sent: boolean; error?: string } | null = null;
    if (normalizedEmail) {
      emailDelivery = await this.emailService.sendEmail({
        to: normalizedEmail,
        subject: `Invitation to join ${family.name} on Family Expense Manager`,
        html: buildInvitationEmailHtml({
          familyName: family.name,
          inviterName: actor.fullName,
          role: invitation.role,
          inviteUrl,
          inviteCode,
        }),
        eventType: 'FAMILY_INVITATION',
        familyGroupId,
      });
    }

    await this.auditService.log({
      familyGroupId,
      actorUserId: actor.id,
      action: 'INVITATION_CREATED',
      entityType: 'family_invitation',
      entityId: invitation.id,
      metadata: { email: normalizedEmail, role: invitation.role, expiresAt },
    });

    return {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      inviteCode: invitation.inviteCode,
      inviteUrl,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      emailDelivery,
    };
  }

  async listFamilyInvitations(familyGroupId: string) {
    if (!this.inviteRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const items = await this.inviteRepo.find({
      where: { familyGroupId },
      order: { createdAt: 'DESC' },
    });

    const now = new Date();
    return items.map((item) => ({
      id: item.id,
      email: item.email,
      role: item.role,
      inviteCode: item.inviteCode,
      status:
        item.status === InvitationStatus.PENDING && item.expiresAt <= now
          ? InvitationStatus.EXPIRED
          : item.status,
      expiresAt: item.expiresAt,
      respondedAt: item.respondedAt,
      createdAt: item.createdAt,
    }));
  }

  async revokeInvitation(familyGroupId: string, invitationId: string, actorUserId: string) {
    if (!this.inviteRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const invitation = await this.inviteRepo.findOne({
      where: { id: invitationId, familyGroupId },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(`Cannot revoke invitation with status ${invitation.status}`);
    }

    invitation.status = InvitationStatus.REVOKED;
    invitation.respondedAt = new Date();
    await this.inviteRepo.save(invitation);

    await this.auditService.log({
      familyGroupId,
      actorUserId,
      action: 'INVITATION_REVOKED',
      entityType: 'family_invitation',
      entityId: invitation.id,
    });

    return { revoked: true };
  }

  async previewInvitation(tokenOrCode: string) {
    if (!this.inviteRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const invitation = await this.findByTokenOrCode(tokenOrCode);
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    const isExpired = invitation.expiresAt <= new Date();
    const effectiveStatus =
      invitation.status === InvitationStatus.PENDING && isExpired
        ? InvitationStatus.EXPIRED
        : invitation.status;

    return {
      id: invitation.id,
      familyGroupId: invitation.familyGroupId,
      familyName: invitation.familyGroup?.name ?? 'Family Group',
      role: invitation.role,
      invitedEmail: invitation.email,
      status: effectiveStatus,
      expiresAt: invitation.expiresAt,
    };
  }

  async acceptInvitation(tokenOrCode: string, user: AuthenticatedUser) {
    if (!this.dataSource || !this.inviteRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const invitation = await this.findByTokenOrCode(tokenOrCode);
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(`Invitation is already ${invitation.status.toLowerCase()}`);
    }

    if (invitation.expiresAt <= new Date()) {
      invitation.status = InvitationStatus.EXPIRED;
      await this.inviteRepo.save(invitation);
      throw new BadRequestException('This invitation has expired');
    }

    if (invitation.email && invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException(
        `This invitation was issued for ${invitation.email}. Please sign in with that email.`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const txInviteRepo = manager.getRepository(FamilyInvitationEntity);
      const txMemberRepo = manager.getRepository(FamilyMemberEntity);
      const txPrefRepo = manager.getRepository(NotificationPreferenceEntity);

      const existingMember = await txMemberRepo.findOne({
        where: {
          familyGroupId: invitation.familyGroupId,
          userId: user.id,
        },
      });

      if (existingMember?.status === FamilyMemberStatus.ACTIVE) {
        throw new ConflictException('You are already an active member of this family group');
      }

      if (existingMember) {
        existingMember.status = FamilyMemberStatus.ACTIVE;
        existingMember.role = invitation.role;
        existingMember.joinedAt = new Date();
        await txMemberRepo.save(existingMember);
      } else {
        await txMemberRepo.save(
          txMemberRepo.create({
            familyGroupId: invitation.familyGroupId,
            userId: user.id,
            role: invitation.role,
            status: FamilyMemberStatus.ACTIVE,
          }),
        );
      }

      const existingPref = await txPrefRepo.findOne({
        where: { userId: user.id, familyGroupId: invitation.familyGroupId },
      });
      if (!existingPref) {
        await txPrefRepo.save(
          txPrefRepo.create({
            userId: user.id,
            familyGroupId: invitation.familyGroupId,
            timezone: user.timezone,
            reminderTime: invitation.familyGroup?.defaultReminderTime ?? '21:00',
          }),
        );
      }

      invitation.status = InvitationStatus.ACCEPTED;
      invitation.acceptedByUserId = user.id;
      invitation.respondedAt = new Date();
      await txInviteRepo.save(invitation);

      await this.auditService.log({
        familyGroupId: invitation.familyGroupId,
        actorUserId: user.id,
        action: 'INVITATION_ACCEPTED',
        entityType: 'family_invitation',
        entityId: invitation.id,
        metadata: { role: invitation.role },
        manager,
      });

      return {
        joined: true,
        familyGroupId: invitation.familyGroupId,
        familyName: invitation.familyGroup?.name ?? 'Family Group',
        role: invitation.role,
      };
    });
  }

  async rejectInvitation(tokenOrCode: string, user: AuthenticatedUser) {
    if (!this.inviteRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    const invitation = await this.findByTokenOrCode(tokenOrCode);
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(`Invitation is already ${invitation.status.toLowerCase()}`);
    }

    if (invitation.email && invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('You can only reject an invitation addressed to your email');
    }

    invitation.status = InvitationStatus.REJECTED;
    invitation.respondedAt = new Date();
    await this.inviteRepo.save(invitation);

    await this.auditService.log({
      familyGroupId: invitation.familyGroupId,
      actorUserId: user.id,
      action: 'INVITATION_REJECTED',
      entityType: 'family_invitation',
      entityId: invitation.id,
    });

    return { rejected: true };
  }

  private async findByTokenOrCode(tokenOrCode: string): Promise<FamilyInvitationEntity | null> {
    if (!this.inviteRepo) {
      return null;
    }

    const trimmed = tokenOrCode.trim();
    const tokenHash = this.sha256(trimmed);

    return this.inviteRepo.findOne({
      where: [{ tokenHash }, { inviteCode: trimmed.toUpperCase() }],
      relations: { familyGroup: true },
    });
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private generateInviteCode(): string {
    const part1 = randomBytes(2).toString('hex').toUpperCase();
    const part2 = randomBytes(2).toString('hex').toUpperCase();
    return `FEM-${part1}-${part2}`;
  }
}
