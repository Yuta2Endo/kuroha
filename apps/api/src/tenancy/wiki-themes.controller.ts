import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type { PublicWiki, WikiThemeResponse } from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PublicRead } from '../database/public-read.decorator';
import { CurrentWikiAccess } from './current-wiki-access.decorator';
import { RequireWikiPermission } from './require-wiki-permission.decorator';
import type { WikiAccess } from './tenancy.types';
import { UpdateWikiThemeDto } from './wiki-theme.dto';
import { WikiThemesService } from './wiki-themes.service';
import { WikiPermissionGuard } from './wiki-permission.guard';

@Controller('wikis/:wikiId/theme')
@UseGuards(SessionGuard)
export class WikiThemesController {
  constructor(@Inject(WikiThemesService) private readonly themes: WikiThemesService) {}

  @Get()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:read')
  get(@CurrentWikiAccess() access: WikiAccess): Promise<WikiThemeResponse> {
    return this.themes.get(access.wiki.id);
  }

  @Patch()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:update')
  update(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(
      new ValidationPipe({
        expectedType: UpdateWikiThemeDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: UpdateWikiThemeDto,
  ): Promise<WikiThemeResponse> {
    return this.themes.update(access.wiki.id, auth.user.id, dto);
  }
}

@PublicRead()
@Controller('public/wikis')
export class PublicWikisController {
  constructor(@Inject(WikiThemesService) private readonly themes: WikiThemesService) {}

  @Get(':slug')
  get(@Param('slug') slug: string): Promise<PublicWiki> {
    return this.themes.publicBySlug(slug);
  }
}
