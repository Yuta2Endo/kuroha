import { Body, Controller, Delete, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';

import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionGuard } from '../auth/session.guard';
import { StepUpDto } from './step-up.dto';
import { StepUpService, type StepUpStatus } from './step-up.service';

const bodyPipe = (expectedType: typeof StepUpDto) =>
  new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

@Controller('auth/step-up')
@UseGuards(SessionGuard)
export class StepUpController {
  constructor(@Inject(StepUpService) private readonly stepUp: StepUpService) {}

  @Get()
  status(@CurrentAuth() auth: AuthContext): Promise<StepUpStatus> {
    return this.stepUp.status(auth.user.id, auth.sessionId);
  }

  @Delete()
  revoke(@CurrentAuth() auth: AuthContext): Promise<StepUpStatus> {
    return this.stepUp.revoke(auth.user.id, auth.sessionId);
  }

  @Post()
  confirm(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(StepUpDto)) body: StepUpDto,
  ): Promise<StepUpStatus> {
    return this.stepUp.confirm(auth.user.id, auth.sessionId, {
      password: body.password,
      code: body.code,
      cookie: auth.cookie,
    });
  }
}
