import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { CurrentUser, FamilyRoles, Public } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { FamilyRolesGuard } from '../../common/guards/family-roles.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { FamilyMemberRole } from '../../database/enums/database.enums.js';
import { InvitationsService } from './invitations.service.js';

export class CreateInvitationDto {
  @ApiPropertyOptional({ example: 'brother@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ enum: FamilyMemberRole, default: FamilyMemberRole.MEMBER })
  @IsOptional()
  @IsEnum(FamilyMemberRole)
  role?: FamilyMemberRole;

  @ApiPropertyOptional({ default: 7, minimum: 1, maximum: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number;
}

export class RespondInvitationDto {
  @ApiProperty({ description: 'Invitation token from URL or invite code (FEM-XXXX-XXXX)' })
  @IsString()
  @MinLength(4)
  tokenOrCode: string;
}

@ApiTags('Invitations')
@Controller()
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @Post('families/:familyId/invitations')
  @ApiOperation({ summary: 'Create a family invitation link, code, and optional email (Admin)' })
  createInvitation(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationsService.createInvitation(familyId, user, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @Get('families/:familyId/invitations')
  @ApiOperation({ summary: 'List family invitations (Admin)' })
  listInvitations(@Param('familyId') familyId: string) {
    return this.invitationsService.listFamilyInvitations(familyId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @Delete('families/:familyId/invitations/:invitationId')
  @ApiOperation({ summary: 'Revoke a pending family invitation (Admin)' })
  revokeInvitation(
    @Param('familyId') familyId: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.invitationsService.revokeInvitation(familyGroupIdParam(familyId), invitationId, user.id);
  }

  @Public()
  @Get('invitations/preview')
  @ApiOperation({ summary: 'Preview invitation metadata safely using token or code' })
  previewInvitation(@Query('token') token: string) {
    return this.invitationsService.previewInvitation(token ?? '');
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept a family invitation' })
  acceptInvitation(@Body() dto: RespondInvitationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.invitationsService.acceptInvitation(dto.tokenOrCode, user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('invitations/reject')
  @ApiOperation({ summary: 'Reject a family invitation' })
  rejectInvitation(@Body() dto: RespondInvitationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.invitationsService.rejectInvitation(dto.tokenOrCode, user);
  }
}

function familyGroupIdParam(familyId: string): string {
  return familyId;
}
