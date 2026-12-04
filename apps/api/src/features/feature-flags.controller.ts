import { Controller, Get, Inject, Query } from '@nestjs/common';

import type { PublicFeatures } from '@kuroha/contracts';

import { PublicRead } from '../database/public-read.decorator';
import { FeatureFlagsService } from './feature-flags.service';

@PublicRead()
@Controller('public/features')
export class PublicFeaturesController {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  @Get()
  list(@Query('wiki') wiki?: string): Promise<PublicFeatures> {
    return this.flags.listPublic(wiki);
  }
}
