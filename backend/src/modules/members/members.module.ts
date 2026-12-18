import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl ? [TypeOrmModule.forFeature([FamilyMemberEntity])] : [],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}
