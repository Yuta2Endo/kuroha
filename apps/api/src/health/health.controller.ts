import { Controller, Get, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';

import {
  healthResponseSchema,
  readinessResponseSchema,
  type HealthResponse,
  type ReadinessResponse,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';

@Controller('health')
export class HealthController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  getHealth(): HealthResponse {
    return healthResponseSchema.parse({
      status: 'ok',
      service: 'kuroha-api',
      version: '0.1.0',
    });
  }

  @Get('ready')
  async getReadiness(@Res({ passthrough: true }) response: Response): Promise<ReadinessResponse> {
    try {
      await this.database.query('select 1');
      return readinessResponseSchema.parse({
        status: 'ok',
        checks: { database: 'ok' },
        timestamp: new Date().toISOString(),
      });
    } catch {
      response.status(503);
      return readinessResponseSchema.parse({
        status: 'error',
        checks: { database: 'error' },
        timestamp: new Date().toISOString(),
      });
    }
  }
}
