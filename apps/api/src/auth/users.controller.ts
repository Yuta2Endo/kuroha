import { Controller, Get, UseGuards } from '@nestjs/common';

import type { PublicUser } from '@kuroha/contracts';

import type { AuthContext } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionGuard } from './session.guard';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  @Get('me')
  me(@CurrentAuth() auth: AuthContext): PublicUser {
    return auth.user;
  }
}
