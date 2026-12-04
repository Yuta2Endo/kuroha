import { Module } from '@nestjs/common';

import { SessionCacheService } from './session-cache.service';
import { SessionGuard } from './session.guard';
import { SessionRevocationService } from './session-revocation.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController],
  providers: [SessionGuard, SessionCacheService, SessionRevocationService],
  exports: [SessionGuard, SessionCacheService, SessionRevocationService],
})
export class AuthModule {}
