import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE_ENTITIES } from './entities/index.js';
import { SystemSeedService } from './seeds/system-seed.service.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl ? [TypeOrmModule.forFeature(DATABASE_ENTITIES)] : [],
  providers: [SystemSeedService],
  exports: [SystemSeedService],
})
export class DatabaseModule {}
