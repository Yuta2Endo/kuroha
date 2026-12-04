import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';

import type { AuthSession, PublicUser } from '@kuroha/contracts';

import { AuthService } from './auth.service';
import type { AuthContext } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionGuard } from './session.guard';
// DTO classes are runtime values used by Nest's validation metadata.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { UpdateProfileDto } from './dto/auth.dto';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Get('me')
  me(@CurrentAuth() auth: AuthContext): PublicUser {
    return auth.user;
  }

  @Patch('me')
  updateProfile(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    return this.auth.updateProfile(auth.user.id, dto);
  }

  @Get('me/sessions')
  async sessions(@CurrentAuth() auth: AuthContext): Promise<{ sessions: AuthSession[] }> {
    return {
      sessions: await this.auth.listSessions(auth.user.id, auth.sessionId),
    };
  }

  @Delete('me/sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @CurrentAuth() auth: AuthContext,
    @Param('id', new ParseUUIDPipe({ version: '4' })) sessionId: string,
  ): Promise<void> {
    await this.auth.revokeSession(auth.user.id, sessionId);
  }
}
