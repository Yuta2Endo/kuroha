import { Module } from '@nestjs/common';

import { SecurityEventsController } from './security-events.controller';
import { SecurityEventsService } from './security-events.service';
import { SessionCacheService } from './session-cache.service';
import { SessionGuard } from './session.guard';
import { SessionRevocationService } from './session-revocation.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController, SecurityEventsController],
  providers: [SessionGuard, SessionCacheService, SessionRevocationService, SecurityEventsService],
  exports: [SessionGuard, SessionCacheService, SessionRevocationService],
})
export class AuthModule {}
