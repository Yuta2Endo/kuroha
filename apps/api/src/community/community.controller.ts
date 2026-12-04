import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type {
  CommunitySettings,
  DiscussionForum,
  ModerationQueue,
  NotificationList,
  NotificationPreferences,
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
  CreatePostDto,
  CreateReportDto,
  CreateThreadDto,
  ModerationActionDto,
  UpdateCommunitySettingsDto,
  UpdateNotificationPreferencesDto,
} from './community.dto';
import { CommunityService } from './community.service';
import { NotificationService } from './notification.service';

const bodyPipe = <T>(expectedType: new () => T) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@PublicRead()
@Controller('public/wikis')
export class PublicCommunityController {
  constructor(@Inject(CommunityService) private readonly community: CommunityService) {}

  @Get(':slug/discussions')
  forum(
    @Param('slug') slug: string,
    @Query('pageSlug') pageSlug?: string,
  ): Promise<DiscussionForum> {
    return this.community.publicForum(slug, pageSlug);
  }
}

@Controller('wikis/:wikiId')
@UseGuards(SessionGuard)
export class CommunityController {
  constructor(@Inject(CommunityService) private readonly community: CommunityService) {}

  @Get('community/settings')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:settings')
  settings(@CurrentWikiAccess() access: WikiAccess): Promise<CommunitySettings> {
    return this.community.getSettings(access.wiki.id);
  }

  @Patch('community/settings')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:settings')
  updateSettings(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(UpdateCommunitySettingsDto)) dto: UpdateCommunitySettingsDto,
  ): Promise<CommunitySettings> {
    return this.community.updateSettings(access.wiki.id, auth.user.id, dto);
  }

  @Post('discussions')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:post')
  createThread(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Body(bodyPipe(CreateThreadDto)) dto: CreateThreadDto,
  ) {
    return this.community.createThread(access.wiki.id, auth.user.id, dto);
  }

  @Post('discussions/:threadId/posts')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:post')
  createPost(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('threadId') threadId: string,
    @Body(bodyPipe(CreatePostDto)) dto: CreatePostDto,
  ) {
    return this.community.createPost(access.wiki.id, threadId, auth.user.id, dto);
  }
}

@Controller('reports')
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(@Inject(CommunityService) private readonly community: CommunityService) {}

  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body(bodyPipe(CreateReportDto)) dto: CreateReportDto) {
    return this.community.createReport(auth.user.id, dto);
  }
}

@Controller('wikis/:wikiId/moderation')
@UseGuards(SessionGuard)
export class ModerationController {
  constructor(@Inject(CommunityService) private readonly community: CommunityService) {}

  @Get('reports')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:moderate')
  queue(
    @CurrentWikiAccess() access: WikiAccess,
    @Query('status') status?: string,
  ): Promise<ModerationQueue> {
    return this.community.getQueue(access.wiki.id, status);
  }

  @Post('reports/:reportId/actions')
  @UseGuards(WikiPermissionGuard)
  @RequireWikiPermission('community:moderate')
  act(
    @CurrentAuth() auth: AuthContext,
    @CurrentWikiAccess() access: WikiAccess,
    @Param('reportId') reportId: string,
    @Body(bodyPipe(ModerationActionDto)) dto: ModerationActionDto,
  ) {
    return this.community.applyModerationAction(access.wiki.id, reportId, auth.user.id, dto);
  }
}

@Controller('notifications')
@UseGuards(SessionGuard)
export class NotificationsController {
  constructor(@Inject(NotificationService) private readonly notifications: NotificationService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<NotificationList> {
    return this.notifications.list(auth.user.id);
  }

  @Get('preferences')
  preferences(@CurrentAuth() auth: AuthContext): Promise<NotificationPreferences> {
    return this.notifications.getPreferences(auth.user.id);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(UpdateNotificationPreferencesDto)) dto: UpdateNotificationPreferencesDto,
  ): Promise<NotificationPreferences> {
    return this.notifications.updatePreferences(auth.user.id, dto);
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentAuth() auth: AuthContext): Promise<void> {
    await this.notifications.markAllRead(auth.user.id);
  }

  @Post(':notificationId/read')
  @HttpCode(204)
  async read(
    @CurrentAuth() auth: AuthContext,
    @Param('notificationId') notificationId: string,
  ): Promise<void> {
    await this.notifications.markRead(auth.user.id, notificationId);
  }
}
