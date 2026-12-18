import type { DataSource } from 'typeorm';
import { AppDataSource } from './data-source.js';
import { DATABASE_ENTITIES } from './entities/index.js';
import { InitialSchema1700000000000 } from './migrations/1700000000000-InitialSchema.js';
import {
  SYSTEM_EXPENSE_CATEGORIES,
  SYSTEM_INCOME_CATEGORIES,
  SYSTEM_PAYMENT_METHODS,
} from './seeds/system-defaults.js';
import { SystemSeedService } from './seeds/system-seed.service.js';

describe('Database Schema & Seeds', () => {
  it('registers all 19 TypeORM entities on AppDataSource', () => {
    expect(DATABASE_ENTITIES).toHaveLength(19);
    expect(AppDataSource.options.entities).toHaveLength(19);
  });

  it('defines expected system default categories and payment methods', () => {
    expect(SYSTEM_EXPENSE_CATEGORIES).toHaveLength(18);
    expect(SYSTEM_INCOME_CATEGORIES).toHaveLength(5);
    expect(SYSTEM_PAYMENT_METHODS).toHaveLength(7);
  });

  it('executes InitialSchema up and down queries cleanly against a QueryRunner', async () => {
    const executedQueries: string[] = [];
    const mockQueryRunner = {
      query: vi.fn((sql: string) => {
        executedQueries.push(sql);
        return Promise.resolve();
      }),
    };

    const migration = new InitialSchema1700000000000();
    await migration.up(mockQueryRunner as never);

    expect(executedQueries.some((sql) => sql.includes('CREATE TABLE "users"'))).toBe(true);
    expect(executedQueries.some((sql) => sql.includes('CREATE TABLE "transactions"'))).toBe(true);
    expect(
      executedQueries.some((sql) => sql.includes('CREATE TABLE "transaction_allocations"')),
    ).toBe(true);
    expect(
      executedQueries.some((sql) => sql.includes('CREATE TABLE "transaction_visibility_members"')),
    ).toBe(true);
    expect(executedQueries.some((sql) => sql.includes('CREATE TABLE "audit_logs"'))).toBe(true);

    executedQueries.length = 0;
    await migration.down(mockQueryRunner as never);
    expect(executedQueries.some((sql) => sql.includes('DROP TABLE IF EXISTS "users"'))).toBe(true);
  });

  it('seeds missing system categories and payment methods idempotently', async () => {
    const findOneMock = vi.fn().mockResolvedValue(null);
    const createMock = vi.fn((entity: unknown) => entity);
    const saveMock = vi.fn((entity: unknown) => Promise.resolve(entity));

    const mockDataSource = {
      isInitialized: true,
      getRepository: vi.fn(() => ({
        findOne: findOneMock,
        create: createMock,
        save: saveMock,
      })),
    } as unknown as DataSource;

    const seeder = new SystemSeedService(mockDataSource);
    const result = await seeder.seedSystemDefaults();

    expect(result.categoriesInserted).toBe(23);
    expect(result.paymentMethodsInserted).toBe(7);
    expect(saveMock).toHaveBeenCalledTimes(30);
  });
});
