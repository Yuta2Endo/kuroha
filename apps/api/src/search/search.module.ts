import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { PublicSearchController, SearchAdminController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [AuthModule, DatabaseModule, TenancyModule],
  controllers: [PublicSearchController, SearchAdminController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
