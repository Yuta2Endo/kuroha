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
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { RequireWikiPermission } from './require-wiki-permission.decorator';
import type { WikiMemberSummary } from './tenancy.types';
import { AddWikiMemberDto, UpdateWikiMemberDto } from './wiki.dto';
import { WikiMembersService } from './wiki-members.service';
import { WikiPermissionGuard } from './wiki-permission.guard';

@Controller('wikis/:wikiId/members')
@UseGuards(SessionGuard)
export class WikiMembersController {
  constructor(@Inject(WikiMembersService) private readonly members: WikiMembersService) {}

  @Get()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_members')
  list(
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
  ): Promise<WikiMemberSummary[]> {
    return this.members.list(wikiId);
  }

  @Post()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_members')
  add(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Body(
      new ValidationPipe({
        expectedType: AddWikiMemberDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: AddWikiMemberDto,
  ): Promise<WikiMemberSummary> {
    return this.members.add(wikiId, auth.user.id, dto.email, dto.role);
  }

  @Patch(':userId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_members')
  updateRole(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body(
      new ValidationPipe({
        expectedType: UpdateWikiMemberDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: UpdateWikiMemberDto,
  ): Promise<WikiMemberSummary> {
    return this.members.updateRole(wikiId, auth.user.id, userId, dto.role);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_members')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
  ): Promise<void> {
    await this.members.remove(wikiId, auth.user.id, userId);
  }
}
