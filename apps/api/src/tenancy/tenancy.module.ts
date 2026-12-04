import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { StepUpModule } from '../step-up/step-up.module';
import { AuditService } from './audit.service';
import { TenantContextController } from './tenant-context.controller';
import { TenantContextService } from './tenant-context.service';
import { WikiAccessService } from './wiki-access.service';
import { WikiDomainsController } from './wiki-domains.controller';
import { WikiExportService } from './wiki-export.service';
import {
  DOMAIN_DNS_RESOLVER,
  WikiDomainsService,
  nodeDomainDnsResolver,
} from './wiki-domains.service';
import { WikiMembersController } from './wiki-members.controller';
import { WikiMembersService } from './wiki-members.service';
import { WikiPermissionGuard } from './wiki-permission.guard';
import { WikiThemesController, PublicWikisController } from './wiki-themes.controller';
import { WikiThemesService } from './wiki-themes.service';
import { WikisController } from './wikis.controller';
import { WikisService } from './wikis.service';

@Module({
  imports: [AuthModule, DatabaseModule, StepUpModule],
  controllers: [
    TenantContextController,
    WikisController,
    WikiMembersController,
    WikiDomainsController,
    WikiThemesController,
    PublicWikisController,
  ],
  providers: [
    AuditService,
    WikisService,
    WikiAccessService,
    WikiExportService,
    WikiMembersService,
    WikiDomainsService,
    WikiThemesService,
    TenantContextService,
    WikiPermissionGuard,
    {
      provide: DOMAIN_DNS_RESOLVER,
      useValue: nodeDomainDnsResolver,
    },
  ],
  exports: [AuditService, WikisService, WikiAccessService],
})
export class TenancyModule {}
