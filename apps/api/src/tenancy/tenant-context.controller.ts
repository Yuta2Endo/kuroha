import { Controller, Get, Headers, Inject } from '@nestjs/common';

import type { TenantContext } from './tenancy.types';
import { TenantContextService } from './tenant-context.service';

@Controller('tenant')
export class TenantContextController {
  constructor(@Inject(TenantContextService) private readonly tenants: TenantContextService) {}

  @Get('context')
  context(@Headers('host') host: string | undefined): Promise<TenantContext> {
    return this.tenants.resolve(host);
  }
}
