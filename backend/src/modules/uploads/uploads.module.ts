import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMemberEntity } from '../../database/entities/family-member.entity.js';
import { UploadsController } from './uploads.controller.js';
import { UploadsService } from './uploads.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Global()
@Module({
  imports: hasDatabaseUrl ? [TypeOrmModule.forFeature([FamilyMemberEntity])] : [],
  controllers: [UploadsController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
