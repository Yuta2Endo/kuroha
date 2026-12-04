import { Controller, Get, Inject, UseGuards } from '@nestjs/common';

import type { SecurityEventList } from '@kuroha/contracts';

import { SecurityEventsService } from './security-events.service';
import type { AuthContext } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionGuard } from './session.guard';

@Controller('auth/security-events')
@UseGuards(SessionGuard)
export class SecurityEventsController {
  constructor(@Inject(SecurityEventsService) private readonly events: SecurityEventsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<SecurityEventList> {
    return this.events.listForUser(auth.user.id);
  }
}
