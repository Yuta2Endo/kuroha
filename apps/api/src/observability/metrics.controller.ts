import { Controller, Get, Headers, Inject, Res, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { renderMetrics } from './metrics';

@Controller('metrics')
export class MetricsController {
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  @Get()
  getMetrics(
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): string {
    if (this.env.METRICS_TOKEN && authorization !== `Bearer ${this.env.METRICS_TOKEN}`) {
      throw new UnauthorizedException({
        code: 'METRICS_UNAUTHORIZED',
        message: 'Metrics access is restricted.',
      });
    }
    response.type('text/plain; version=0.0.4; charset=utf-8');
    return renderMetrics();
  }
}
