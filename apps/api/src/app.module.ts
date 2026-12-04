import { Module } from '@nestjs/common';

import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { ContentModule } from './content/content.module';
import { MediaModule } from './media/media.module';
import { SearchModule } from './search/search.module';
import { HealthController } from './health/health.controller';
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
  ],
  controllers: [HealthController],
})
export class AppModule {}
