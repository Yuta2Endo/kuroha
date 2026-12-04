import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import type { BetaFeedback, BetaFeedbackList } from '@kuroha/contracts';

import { CurrentAuth } from '../auth/current-auth.decorator';
import type { AuthContext } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PlatformPermissionGuard } from '../platform/platform-permission.guard';
import { RequirePlatformPermission } from '../platform/require-platform-permission.decorator';
import { CreateFeedbackDto, TriageFeedbackDto } from './feedback.dto';
import { FeedbackService } from './feedback.service';

const bodyPipe = <T>(expectedType: new () => T) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@Controller('feedback')
@UseGuards(SessionGuard)
export class FeedbackController {
  constructor(@Inject(FeedbackService) private readonly feedback: FeedbackService) {}

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(CreateFeedbackDto)) dto: CreateFeedbackDto,
  ): Promise<BetaFeedback> {
    return this.feedback.create(auth.user.id, dto);
  }
}

@Controller('platform/feedback')
@UseGuards(SessionGuard, PlatformPermissionGuard)
export class PlatformFeedbackController {
  constructor(@Inject(FeedbackService) private readonly feedback: FeedbackService) {}

  @Get()
  @RequirePlatformPermission('platform:feedback_manage')
  list(@Query('status') status?: string): Promise<BetaFeedbackList> {
    return this.feedback.listForPlatform(status);
  }

  @Patch(':feedbackId')
  @RequirePlatformPermission('platform:feedback_manage')
  triage(
    @CurrentAuth() auth: AuthContext,
    @Param('feedbackId') feedbackId: string,
    @Body(bodyPipe(TriageFeedbackDto)) dto: TriageFeedbackDto,
  ): Promise<BetaFeedback> {
    return this.feedback.triage(auth.user.id, feedbackId, dto);
  }
}
