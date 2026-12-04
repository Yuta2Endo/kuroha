import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { CommunityModule } from '../community/community.module';
import { DatabaseModule } from '../database/database.module';
import { FeaturesModule } from '../features/features.module';
import { FeedbackModule } from '../feedback/feedback.module';
import { PlatformFeedbackController } from '../feedback/feedback.controller';
import { TenancyModule } from '../tenancy/tenancy.module';
import { StepUpModule } from '../step-up/step-up.module';
import { PlatformAccessService } from './platform-access.service';
import { PlatformAuditService } from './platform-audit.service';
import {
  PlatformAuditController,
  PlatformFeatureFlagsController,
  PlatformOverviewController,
  PlatformReviewController,
  PlatformSessionController,
  PlatformStaffController,
  PlatformTenantsController,
  SupportAccessController,
} from './platform.controller';
import { PlatformPermissionGuard } from './platform-permission.guard';
import { PlatformReviewService } from './platform-review.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { SupportAccessService } from './support-access.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    TenancyModule,
    FeaturesModule,
    CommunityModule,
    FeedbackModule,
    StepUpModule,
  ],
  controllers: [
    PlatformSessionController,
    PlatformOverviewController,
    PlatformTenantsController,
    PlatformStaffController,
    PlatformAuditController,
    PlatformReviewController,
    PlatformFeatureFlagsController,
    SupportAccessController,
    PlatformFeedbackController,
  ],
  providers: [
    PlatformAccessService,
    PlatformAuditService,
    PlatformTenantsService,
    SupportAccessService,
    PlatformReviewService,
    PlatformPermissionGuard,
  ],
  exports: [PlatformAccessService],
})
export class PlatformModule {}
