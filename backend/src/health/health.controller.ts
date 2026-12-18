import { Controller, Get, Optional } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface HealthCheckResponse {
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: 'up' | 'down' | 'not_configured';
    message?: string;
  };
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Check API and database health' })
  @ApiResponse({ status: 200, description: 'Health status payload' })
  async getHealth(): Promise<HealthCheckResponse> {
    let dbStatus: 'up' | 'down' | 'not_configured' = 'not_configured';
    let dbMessage: string | undefined;

    if (this.dataSource && this.dataSource.isInitialized) {
      try {
        await this.dataSource.query('SELECT 1');
        dbStatus = 'up';
      } catch (err) {
        dbStatus = 'down';
        dbMessage = err instanceof Error ? err.message : 'Database ping failed';
      }
    }

    return {
      status: dbStatus === 'down' ? 'degraded' : 'ok',
      service: 'family-expense-manager-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbStatus,
        ...(dbMessage ? { message: dbMessage } : {}),
      },
    };
  }
}
