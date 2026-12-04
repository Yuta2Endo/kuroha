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
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { RequireWikiPermission } from './require-wiki-permission.decorator';
import type { WikiDomainSummary } from './tenancy.types';
import { AddWikiDomainDto } from './wiki.dto';
import { WikiDomainsService } from './wiki-domains.service';
import { WikiPermissionGuard } from './wiki-permission.guard';

@Controller('wikis/:wikiId/domains')
@UseGuards(SessionGuard)
export class WikiDomainsController {
  constructor(@Inject(WikiDomainsService) private readonly domains: WikiDomainsService) {}

  @Get()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_domains')
  list(
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
  ): Promise<WikiDomainSummary[]> {
    return this.domains.list(wikiId);
  }

  @Post()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_domains')
  create(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Body(
      new ValidationPipe({
        expectedType: AddWikiDomainDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: AddWikiDomainDto,
  ) {
    return this.domains.create(wikiId, auth.user.id, dto.hostname);
  }

  @Post(':domainId/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_domains')
  verify(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Param('domainId', new ParseUUIDPipe({ version: '4' })) domainId: string,
  ): Promise<WikiDomainSummary> {
    return this.domains.verify(wikiId, auth.user.id, domainId);
  }

  @Delete(':domainId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('wiki:manage_domains')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId', new ParseUUIDPipe({ version: '4' })) wikiId: string,
    @Param('domainId', new ParseUUIDPipe({ version: '4' })) domainId: string,
  ): Promise<void> {
    await this.domains.remove(wikiId, auth.user.id, domainId);
  }
}
