import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyGroupEntity } from '../../database/entities/family-group.entity.js';
import { FamilyInvitationEntity } from '../../database/entities/family-invitation.entity.js';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { NotificationPreferenceEntity } from '../../database/entities/notification-preference.entity.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl
    ? [
        TypeOrmModule.forFeature([
          FamilyInvitationEntity,
          FamilyGroupEntity,
          FamilyMemberEntity,
          NotificationPreferenceEntity,
        ]),
      ]
    : [],
  controllers: [InvitationsController],
  providers: [InvitationsService],
  exports: [InvitationsService],
})
export class InvitationsModule {}
