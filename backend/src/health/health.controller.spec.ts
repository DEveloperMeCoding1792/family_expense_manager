import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('returns ok with database not_configured when no DataSource is present', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    const controller = moduleRef.get(HealthController);
    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('family-expense-manager-api');
    expect(result.database.status).toBe('not_configured');
  });

  it('returns ok with database up when DataSource query succeeds', async () => {
    const queryMock = vi.fn().mockResolvedValue([{ '?column?': 1 }]);
    const mockDataSource = {
      isInitialized: true,
      query: queryMock,
    } as unknown as DataSource;

    const controller = new HealthController(mockDataSource);
    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.database.status).toBe('up');
    expect(queryMock).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns degraded with database down when DataSource query throws', async () => {
    const mockDataSource = {
      isInitialized: true,
      query: vi.fn().mockRejectedValue(new Error('Connection refused')),
    } as unknown as DataSource;

    const controller = new HealthController(mockDataSource);
    const result = await controller.getHealth();

    expect(result.status).toBe('degraded');
    expect(result.database.status).toBe('down');
    expect(result.database.message).toBe('Connection refused');
  });
});
