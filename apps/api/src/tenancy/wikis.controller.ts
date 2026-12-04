import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Res,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import type { WikiArchive } from '@kuroha/contracts';
import type { Response } from 'express';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { AuditService } from './audit.service';
import { CurrentWikiAccess } from './current-wiki-access.decorator';
import { RequireWikiPermission } from './require-wiki-permission.decorator';
import type { WikiAccess, WikiSummary } from './tenancy.types';
import { CreateWikiDto, UpdateWikiDto } from './wiki.dto';
import { WikiExportService } from './wiki-export.service';
import { WikiPermissionGuard } from './wiki-permission.guard';
import { WikisService } from './wikis.service';

@Controller('wikis')
@UseGuards(SessionGuard)
export class WikisController {
  constructor(
    @Inject(WikisService) private readonly wikis: WikisService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WikiExportService) private readonly exportService: WikiExportService,
  ) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<WikiSummary[]> {
    return this.wikis.listForUser(auth.user.id);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(
      new ValidationPipe({
        expectedType: CreateWikiDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: CreateWikiDto,
  ): Promise<WikiSummary> {
    return this.wikis.create(auth.user.id, dto);
  }

  @Get(':wikiId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:read')
  get(@CurrentWikiAccess() access: WikiAccess): WikiSummary {
    return access.wiki;
  }

  @Patch(':wikiId')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:update')
  update(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(
      new ValidationPipe({
        expectedType: UpdateWikiDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: UpdateWikiDto,
  ): Promise<WikiSummary> {
    return this.wikis.update(access.wiki.id, auth.user.id, dto);
  }

  @Post(':wikiId/activate')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_lifecycle')
  activate(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
  ): Promise<WikiSummary> {
    return this.wikis.transition(access.wiki.id, auth.user.id, 'activate');
  }

  @Post(':wikiId/suspend')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_lifecycle')
  suspend(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
  ): Promise<WikiSummary> {
    return this.wikis.transition(access.wiki.id, auth.user.id, 'suspend');
  }

  @Post(':wikiId/archive')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_lifecycle')
  archive(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
  ): Promise<WikiSummary> {
    return this.wikis.transition(access.wiki.id, auth.user.id, 'archive');
  }

  @Get(':wikiId/audit')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:audit_read')
  auditLog(@CurrentWikiAccess() access: WikiAccess) {
    return this.audit.listForWiki(access.wiki.id);
  }

  @Get(':wikiId/export')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:export')
  async export(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Res({ passthrough: true }) response: Response,
  ): Promise<WikiArchive> {
    const archive = await this.exportService.build(access.wiki, auth.user.id);
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${access.wiki.slug}-export-${archive.exportedAt.slice(0, 10)}.json"`,
    );
    response.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
    return archive;
  }
}
