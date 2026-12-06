import { Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';

import type { SearchResponse } from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PublicRead } from '../database/public-read.decorator';
import { CurrentWikiAccess } from '../tenancy/current-wiki-access.decorator';
import { RequireWikiPermission } from '../tenancy/require-wiki-permission.decorator';
import type { WikiAccess } from '../tenancy/tenancy.types';
import { WikiPermissionGuard } from '../tenancy/wiki-permission.guard';
import { SearchService } from './search.service';

@PublicRead()
@Controller('public')
export class PublicSearchController {
  constructor(@Inject(SearchService) private readonly search: SearchService) {}

  @Get('search')
  global(
    @Query('q') query?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<SearchResponse> {
    return this.search.publicSearch(query ?? '', limit, offset);
  }

  @Get('wikis/:slug/search')
  wiki(
    @Param('slug') slug: string,
    @Query('q') query?: string,
    @Query('limit') limit?: string,
  ): Promise<SearchResponse> {
    return this.search.publicWikiSearch(slug, query ?? '', limit);
  }
}

@Controller('wikis/:wikiId/search')
@UseGuards(SessionGuard)
export class SearchAdminController {
  constructor(@Inject(SearchService) private readonly search: SearchService) {}

  @Post('reindex')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('search:reindex')
  async reindex(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
  ): Promise<{ indexed: number }> {
    void auth;
    const indexed = await this.search.reindexWiki(access.wiki.id);
    return { indexed };
  }
}
