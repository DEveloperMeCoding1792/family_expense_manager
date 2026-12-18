import { existsSync } from 'node:fs';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { DATABASE_ENTITIES } from './entities/index.js';
import { InitialSchema1700000000000 } from './migrations/1700000000000-InitialSchema.js';
import { AddGoogleAuthToUsers1700000000001 } from './migrations/1700000000001-AddGoogleAuthToUsers.js';

if (existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://fem_user:fem_local_password@localhost:5432/family_expense_manager';
const useSsl = process.env.DATABASE_SSL === 'true';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,
  entities: DATABASE_ENTITIES,
  migrations: [InitialSchema1700000000000, AddGoogleAuthToUsers1700000000001],
  synchronize: false,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});
