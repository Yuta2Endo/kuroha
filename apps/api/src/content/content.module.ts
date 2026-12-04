import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { SearchModule } from '../search/search.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { MarkdownService } from './markdown.service';
import { PagesController, PublicPagesController, TaxonomyController } from './pages.controller';
import { PagesService } from './pages.service';

@Module({
  imports: [AuthModule, DatabaseModule, TenancyModule, SearchModule],
  controllers: [PagesController, TaxonomyController, PublicPagesController],
  providers: [MarkdownService, PagesService],
  exports: [PagesService],
})
export class ContentModule {}
