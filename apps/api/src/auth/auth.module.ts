import { Module } from '@nestjs/common';

import { AuthController } from './auth.controller';
import { AuthEventService } from './auth-event.service';
import { AuthService } from './auth.service';
import { RateLimitService } from './rate-limit.service';
import { SessionGuard } from './session.guard';
import { SessionService } from './session.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [AuthController, UsersController],
  providers: [AuthService, AuthEventService, RateLimitService, SessionService, SessionGuard],
  exports: [SessionService],
})
export class AuthModule {}
