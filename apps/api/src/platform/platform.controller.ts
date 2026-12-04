import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type {
  PlatformAccess,
  FeatureFlag,
  FeatureFlagList,
  PlatformAuditActions,
  PlatformAuditList,
  PlatformAuditVerification,
  PlatformOverview,
  PlatformReview,
  PlatformSession,
  PlatformStaff,
  PlatformTenant,
  PlatformTenantDetail,
  SupportAccessGrant,
  SupportAccessList,
  SupportView,
} from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { CurrentPlatformAccess } from './current-platform-access.decorator';
import { PlatformAccessService } from './platform-access.service';
import { PlatformAuditService } from './platform-audit.service';
import {
  CreateStaffDto,
  FeatureFlagCreateDto,
  FeatureFlagOverrideDto,
  FeatureFlagUpdateDto,
  RecordAccessReviewDto,
  RevokeSupportDto,
  SupportAccessDto,
  TenantLifecycleDto,
  UpdateStaffDto,
} from './platform.dto';
import { PlatformPermissionGuard } from './platform-permission.guard';
import { PlatformReviewService } from './platform-review.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { RequirePlatformPermission } from './require-platform-permission.decorator';
import { SupportAccessService } from './support-access.service';

const bodyPipe = <T>(expectedType: new () => T) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@Controller('platform')
@UseGuards(SessionGuard)
export class PlatformSessionController {
  constructor(@Inject(PlatformAccessService) private readonly access: PlatformAccessService) {}

  @Get('session')
  async session(@CurrentAuth() auth: AuthContext): Promise<PlatformSession> {
    return { access: await this.access.getAccess(auth.user.id) };
  }
}

@Controller('platform')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformOverviewController {
  constructor(@Inject(PlatformReviewService) private readonly review: PlatformReviewService) {}

  @Get('overview')
  overview(): Promise<PlatformOverview> {
    return this.review.overview();
  }
}

@Controller('platform/tenants')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformTenantsController {
  constructor(@Inject(PlatformTenantsService) private readonly tenants: PlatformTenantsService) {}

  @Get()
  @RequirePlatformPermission('platform:tenants_read')
  list(
    @Query('status') status?: string,
    @Query('visibility') visibility?: string,
    @Query('q') q?: string,
  ): Promise<PlatformTenant[]> {
    return this.tenants.list({ status, visibility, q });
  }

  @Get(':wikiId')
  @RequirePlatformPermission('platform:tenants_read')
  detail(@Param('wikiId') wikiId: string): Promise<PlatformTenantDetail> {
    return this.tenants.detail(wikiId);
  }

  @Post(':wikiId/lifecycle')
  @RequirePlatformPermission('platform:tenants_manage')
  lifecycle(
    @CurrentAuth() auth: AuthContext,
    @Param('wikiId') wikiId: string,
    @Body(bodyPipe(TenantLifecycleDto)) dto: TenantLifecycleDto,
  ): Promise<PlatformTenant> {
    return this.tenants.transition(auth.user.id, wikiId, dto);
  }
}

@Controller('platform/staff')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformStaffController {
  constructor(@Inject(PlatformAccessService) private readonly access: PlatformAccessService) {}

  @Get()
  @RequirePlatformPermission('platform:staff_manage')
  list(): Promise<PlatformStaff[]> {
    return this.access.listStaff();
  }

  @Post()
  @RequirePlatformPermission('platform:staff_manage')
  grant(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(CreateStaffDto)) dto: CreateStaffDto,
  ): Promise<PlatformStaff> {
    return this.access.grantStaff(auth.user.id, dto);
  }

  @Patch(':userId')
  @RequirePlatformPermission('platform:staff_manage')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('userId') userId: string,
    @Body(bodyPipe(UpdateStaffDto)) dto: UpdateStaffDto,
  ): Promise<PlatformStaff> {
    return this.access.updateStaff(auth.user.id, userId, dto);
  }
}

@Controller('platform/audit')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformAuditController {
  constructor(@Inject(PlatformAuditService) private readonly audit: PlatformAuditService) {}

  @Get()
  @RequirePlatformPermission('platform:audit_read')
  list(
    @Query('action') action?: string,
    @Query('actorUserId') actorUserId?: string,
    @Query('wikiId') wikiId?: string,
    @Query('targetType') targetType?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ): Promise<PlatformAuditList> {
    return this.audit.list({
      action,
      actorUserId,
      wikiId,
      targetType,
      from,
      to,
      cursor,
      limit: limit === undefined ? undefined : Number(limit),
    });
  }

  @Get('actions')
  @RequirePlatformPermission('platform:audit_read')
  actions(): Promise<PlatformAuditActions> {
    return this.audit.actions();
  }

  @Get('verification')
  @RequirePlatformPermission('platform:audit_read')
  verify(): Promise<PlatformAuditVerification> {
    return this.audit.verify();
  }
}

@Controller('platform/access-review')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformReviewController {
  constructor(@Inject(PlatformReviewService) private readonly review: PlatformReviewService) {}

  @Get()
  @RequirePlatformPermission('platform:access_review')
  get(): Promise<PlatformReview> {
    return this.review.review();
  }

  @Post()
  @RequirePlatformPermission('platform:access_review')
  record(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(RecordAccessReviewDto)) dto: RecordAccessReviewDto,
  ) {
    return this.review.record(auth.user.id, dto.notes);
  }
}

@Controller('platform/feature-flags')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformFeatureFlagsController {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  @Get()
  @RequirePlatformPermission('platform:flags_manage')
  list(): Promise<FeatureFlagList> {
    return this.flags.list();
  }

  @Post()
  @RequirePlatformPermission('platform:flags_manage')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(FeatureFlagCreateDto)) dto: FeatureFlagCreateDto,
  ): Promise<FeatureFlag> {
    return this.flags.create(auth.user.id, dto);
  }

  @Patch(':key')
  @RequirePlatformPermission('platform:flags_manage')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('key') key: string,
    @Body(bodyPipe(FeatureFlagUpdateDto)) dto: FeatureFlagUpdateDto,
  ): Promise<FeatureFlag> {
    return this.flags.update(auth.user.id, key, dto);
  }

  @Put(':key/overrides/:wikiId')
  @RequirePlatformPermission('platform:flags_manage')
  setOverride(
    @CurrentAuth() auth: AuthContext,
    @Param('key') key: string,
    @Param('wikiId') wikiId: string,
    @Body(bodyPipe(FeatureFlagOverrideDto)) dto: FeatureFlagOverrideDto,
  ): Promise<FeatureFlag> {
    return this.flags.setOverride(auth.user.id, key, wikiId, dto);
  }

  @Delete(':key/overrides/:wikiId')
  @RequirePlatformPermission('platform:flags_manage')
  @HttpCode(204)
  async removeOverride(
    @CurrentAuth() auth: AuthContext,
    @Param('key') key: string,
    @Param('wikiId') wikiId: string,
  ): Promise<void> {
    await this.flags.removeOverride(auth.user.id, key, wikiId);
  }
}

@Controller('platform')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class SupportAccessController {
  constructor(@Inject(SupportAccessService) private readonly support: SupportAccessService) {}

  @Get('support-access')
  @RequirePlatformPermission('platform:support_access')
  list(@CurrentPlatformAccess() access: PlatformAccess): Promise<SupportAccessList> {
    return this.support.list(access);
  }

  @Post('wikis/:wikiId/support-access')
  @RequirePlatformPermission('platform:support_access')
  grant(
    @CurrentPlatformAccess() access: PlatformAccess,
    @Param('wikiId') wikiId: string,
    @Body(bodyPipe(SupportAccessDto)) dto: SupportAccessDto,
  ): Promise<SupportAccessGrant> {
    return this.support.grant(access, wikiId, dto);
  }

  @Post('support-access/:grantId/revoke')
  @RequirePlatformPermission('platform:support_access')
  revoke(
    @CurrentPlatformAccess() access: PlatformAccess,
    @Param('grantId') grantId: string,
    @Body(bodyPipe(RevokeSupportDto)) dto: RevokeSupportDto,
  ): Promise<SupportAccessGrant> {
    return this.support.revoke(access, grantId, dto);
  }

  @Get('wikis/:wikiId/support-view')
  @RequirePlatformPermission('platform:support_access')
  view(
    @CurrentPlatformAccess() access: PlatformAccess,
    @Param('wikiId') wikiId: string,
  ): Promise<SupportView> {
    return this.support.view(access, wikiId);
  }
}
