import { Controller, Get, Inject, Query } from '@nestjs/common';

import type { PublicFeatures } from '@kuroha/contracts';

import { FeatureFlagsService } from './feature-flags.service';

@Controller('public/features')
export class PublicFeaturesController {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  @Get()
  list(@Query('wiki') wiki?: string): Promise<PublicFeatures> {
    return this.flags.listPublic(wiki);
  }
}
