import { Module } from '@nestjs/common';

import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { ContentModule } from './content/content.module';
import { HealthController } from './health/health.controller';
import { TenancyModule } from './tenancy/tenancy.module';

@Module({
  imports: [ConfigModule, DatabaseModule, AuthModule, TenancyModule, ContentModule],
  controllers: [HealthController],
})
export class AppModule {}
