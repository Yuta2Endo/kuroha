import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import type { MediaAsset, MediaUploadIntent } from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PublicRead } from '../database/public-read.decorator';
import { RequestContextService } from '../database/request-context.service';
import { CurrentWikiAccess } from '../tenancy/current-wiki-access.decorator';
import { RequireWikiPermission } from '../tenancy/require-wiki-permission.decorator';
import type { WikiAccess } from '../tenancy/tenancy.types';
import { WikiPermissionGuard } from '../tenancy/wiki-permission.guard';
import { CreateMediaIntentDto } from './media.dto';
import { MediaService } from './media.service';
import { MediaStorageService } from './media-storage.service';

const bodyPipe = <T>(expectedType: new () => T) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@Controller('wikis/:wikiId/media')
@UseGuards(SessionGuard)
export class MediaController {
  constructor(@Inject(MediaService) private readonly media: MediaService) {}

  @Get()
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('media:read')
  list(@CurrentWikiAccess() access: WikiAccess): Promise<MediaAsset[]> {
    return this.media.list(access.wiki.id);
  }

  @Post('intents')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('media:upload')
  createIntent(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(CreateMediaIntentDto)) dto: CreateMediaIntentDto,
  ): Promise<MediaUploadIntent> {
    return this.media.createIntent(access.wiki.id, auth.user.id, dto);
  }

  @Delete(':assetId')
  @HttpCode(204)
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('media:manage')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('assetId') assetId: string,
  ): Promise<void> {
    await this.media.delete(access.wiki.id, assetId, auth.user.id);
  }
}

@Controller('media/uploads')
export class MediaUploadController {
  constructor(
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
  ) {}

  @Put(':token')
  async upload(@Param('token') token: string, @Req() request: Request): Promise<MediaAsset> {
    const body: unknown = request.body;
    if (!Buffer.isBuffer(body)) {
      throw new BadRequestException({
        code: 'MEDIA_BODY_INVALID',
        message: 'Upload the image bytes with Content-Type: application/octet-stream.',
      });
    }

    // The upload token is the credential for this endpoint. It is not tied to an
    // authenticated session, so the token lookup and subsequent writes run in a
    // short-lived trusted context and must never inherit a caller's tenant.
    return this.requestContext.run({ system: true }, () => this.media.completeUpload(token, body));
  }
}

@PublicRead()
@Controller('public/wikis')
export class PublicMediaController {
  constructor(
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(MediaStorageService) private readonly storage: MediaStorageService,
  ) {}

  @Get(':slug/media/:assetId')
  async get(
    @Param('slug') slug: string,
    @Param('assetId') assetId: string,
    @Query('size') size: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const thumbnail = size === 'thumb';
    const file = await this.media.getPublicFile(slug, assetId, thumbnail);
    response.set({
      'Content-Type': file.contentType,
      'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    });
    return new StreamableFile(await this.storage.createReadStream(file.storageKey));
  }
}
