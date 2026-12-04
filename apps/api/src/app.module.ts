import { Module } from '@nestjs/common';

import { AuthModule } from './auth/auth.module';
import { CommunityModule } from './community/community.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { ContentModule } from './content/content.module';
import { FeaturesModule } from './features/features.module';
import { FeedbackModule } from './feedback/feedback.module';
import { MediaModule } from './media/media.module';
import { PlatformModule } from './platform/platform.module';
import { SearchModule } from './search/search.module';
import { StepUpModule } from './step-up/step-up.module';
import { HealthController } from './health/health.controller';
import { MetricsController } from './observability/metrics.controller';
import { TenancyModule } from './tenancy/tenancy.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthModule,
    TenancyModule,
    ContentModule,
    MediaModule,
    SearchModule,
    CommunityModule,
    FeaturesModule,
    PlatformModule,
    FeedbackModule,
    StepUpModule,
  ],
  controllers: [HealthController, MetricsController],
})
export class AppModule {}
