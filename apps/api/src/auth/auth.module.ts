import { Module } from '@nestjs/common';

import { SessionGuard } from './session.guard';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController],
  providers: [SessionGuard],
  exports: [SessionGuard],
})
export class AuthModule {}
