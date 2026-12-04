import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type {
  PageDetail,
  PageDiff,
  PageRevisionDetail,
  PageRevisionSummary,
} from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PublicRead } from '../database/public-read.decorator';
import { CurrentWikiAccess } from '../tenancy/current-wiki-access.decorator';
import { RequireWikiPermission } from '../tenancy/require-wiki-permission.decorator';
import type { WikiAccess } from '../tenancy/tenancy.types';
import { WikiPermissionGuard } from '../tenancy/wiki-permission.guard';
import {
  ArchivePageDto,
  CreateCategoryDto,
  CreatePageDto,
  CreateTagDto,
  PreviewPageDto,
  RequestChangesDto,
  UpdatePageDto,
} from './page.dto';
import { PagesService } from './pages.service';

const bodyPipe = <T>(expectedType: new () => T) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@Controller('wikis/:wikiId/pages')
@UseGuards(SessionGuard)
export class PagesController {
  constructor(@Inject(PagesService) private readonly pages: PagesService) {}

  @Get()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  list(@CurrentWikiAccess() access: WikiAccess, @Query('status') status?: string) {
    return this.pages.list(access.wiki.id, status);
  }

  @Post()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:create')
  create(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(CreatePageDto)) dto: CreatePageDto,
  ): Promise<PageDetail> {
    return this.pages.create(access.wiki.id, auth.user.id, dto);
  }

  @Post('preview')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:create')
  preview(
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(PreviewPageDto)) dto: PreviewPageDto,
  ) {
    return this.pages.preview(dto.content);
  }

  @Get(':pageId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  get(
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
  ): Promise<PageDetail> {
    return this.pages.get(access.wiki.id, pageId);
  }

  @Patch(':pageId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:update')
  update(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Body(bodyPipe(UpdatePageDto)) dto: UpdatePageDto,
  ): Promise<PageDetail> {
    return this.pages.update(access.wiki.id, pageId, auth.user.id, dto);
  }

  @Post(':pageId/submit')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:submit')
  submit(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
  ): Promise<PageDetail> {
    return this.pages.submit(access.wiki.id, pageId, auth.user.id);
  }

  @Post(':pageId/changes')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:review')
  requestChanges(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Body(bodyPipe(RequestChangesDto)) dto: RequestChangesDto,
  ): Promise<PageDetail> {
    return this.pages.requestChanges(access.wiki.id, pageId, auth.user.id, dto.reason);
  }

  @Post(':pageId/publish')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:publish')
  publish(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
  ): Promise<PageDetail> {
    return this.pages.publish(access.wiki.id, pageId, auth.user.id);
  }

  @Post(':pageId/archive')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:archive')
  archive(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Body(bodyPipe(ArchivePageDto)) dto: ArchivePageDto,
  ): Promise<PageDetail> {
    return this.pages.archive(access.wiki.id, pageId, auth.user.id, dto.reason);
  }

  @Get(':pageId/revisions')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  revisions(
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
  ): Promise<PageRevisionSummary[]> {
    return this.pages.listRevisions(access.wiki.id, pageId);
  }

  @Get(':pageId/revisions/:revisionId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  revision(
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Param('revisionId') revisionId: string,
  ): Promise<PageRevisionDetail> {
    return this.pages.getRevision(access.wiki.id, pageId, revisionId);
  }

  @Get(':pageId/revisions/:revisionId/diff')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  diff(
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Param('revisionId') revisionId: string,
    @Query('to') to?: string,
  ): Promise<PageDiff> {
    return this.pages.diff(access.wiki.id, pageId, revisionId, to);
  }

  @Post(':pageId/restore/:revisionId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:update')
  restore(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('pageId') pageId: string,
    @Param('revisionId') revisionId: string,
  ): Promise<PageDetail> {
    return this.pages.restore(access.wiki.id, pageId, revisionId, auth.user.id);
  }
}

@Controller('wikis/:wikiId')
@UseGuards(SessionGuard)
export class TaxonomyController {
  constructor(@Inject(PagesService) private readonly pages: PagesService) {}

  @Get('categories')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  listCategories(@CurrentWikiAccess() access: WikiAccess) {
    return this.pages.listCategories(access.wiki.id);
  }

  @Post('categories')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:create')
  createCategory(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(CreateCategoryDto)) dto: CreateCategoryDto,
  ) {
    return this.pages.createCategory(access.wiki.id, auth.user.id, dto.slug, dto.name);
  }

  @Get('tags')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:read')
  listTags(@CurrentWikiAccess() access: WikiAccess) {
    return this.pages.listTags(access.wiki.id);
  }

  @Post('tags')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('page:create')
  createTag(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(CreateTagDto)) dto: CreateTagDto,
  ) {
    return this.pages.createTag(access.wiki.id, auth.user.id, dto.slug, dto.name);
  }
}

@PublicRead()
@Controller('public/wikis')
export class PublicPagesController {
  constructor(@Inject(PagesService) private readonly pages: PagesService) {}

  @Get(':slug/pages')
  list(@Param('slug') slug: string) {
    return this.pages.publicList(slug);
  }

  @Get(':slug/pages/:pageSlug')
  get(@Param('slug') slug: string, @Param('pageSlug') pageSlug: string) {
    return this.pages.publicGet(slug, pageSlug);
  }
}
