import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { MarkdownService } from '../content/markdown.service';
import { DatabaseModule } from '../database/database.module';
import { FeaturesModule } from '../features/features.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import {
  CommunityController,
  ModerationController,
  NotificationsController,
  PublicCommunityController,
  ReportsController,
} from './community.controller';
import { CommunityService } from './community.service';
import { NotificationService } from './notification.service';

@Module({
  imports: [AuthModule, DatabaseModule, TenancyModule, FeaturesModule],
  controllers: [
    PublicCommunityController,
    CommunityController,
    ReportsController,
    ModerationController,
    NotificationsController,
  ],
  providers: [MarkdownService, CommunityService, NotificationService],
  exports: [CommunityService, NotificationService],
})
export class CommunityModule {}
