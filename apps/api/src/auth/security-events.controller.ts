import { Controller, Get, Inject, Query, UseGuards, ValidationPipe } from '@nestjs/common';

import type { SecurityEventList } from '@kuroha/contracts';

import { SecurityEventsQueryDto } from './security-events.dto';
import { SecurityEventsService } from './security-events.service';
import type { AuthContext } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionGuard } from './session.guard';

const queryPipe = new ValidationPipe({
  expectedType: SecurityEventsQueryDto,
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@Controller('auth/security-events')
@UseGuards(SessionGuard)
export class SecurityEventsController {
  constructor(@Inject(SecurityEventsService) private readonly events: SecurityEventsService) {}

  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(queryPipe) query: SecurityEventsQueryDto,
  ): Promise<SecurityEventList> {
    return this.events.listForUser(auth.user.id, {
      limit: query.limit,
      cursor: query.cursor,
      category: query.category,
      from: query.from,
      to: query.to,
    });
  }
}
