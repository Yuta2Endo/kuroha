import { Body, Controller, Delete, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';

import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionGuard } from '../auth/session.guard';
import { StepUpPasskeyDto } from './step-up-passkey.dto';
import { StepUpPasskeyOptionsDto } from './step-up-passkey-options.dto';
import { StepUpDto } from './step-up.dto';
import { StepUpService, type StepUpMethods, type StepUpStatus } from './step-up.service';

const bodyPipe = (expectedType: new () => object) =>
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

  @Get('methods')
  methods(@CurrentAuth() auth: AuthContext): Promise<StepUpMethods> {
    return this.stepUp.methods(auth.user.id);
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
      scope: body.scope,
    });
  }

  @Post('passkey/options')
  @HttpCode(200)
  passkeyOptions(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(StepUpPasskeyOptionsDto)) body: StepUpPasskeyOptionsDto,
  ) {
    return this.stepUp.passkeyOptions(auth.user.id, auth.sessionId, body.scope);
  }

  @Post('passkey/verify')
  passkeyVerify(
    @CurrentAuth() auth: AuthContext,
    @Body(bodyPipe(StepUpPasskeyDto)) body: StepUpPasskeyDto,
  ): Promise<StepUpStatus> {
    return this.stepUp.confirmPasskey(auth.user.id, auth.sessionId, body.response);
  }
}
