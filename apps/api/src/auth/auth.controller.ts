import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { AuthService } from './auth.service';
import {
  clearCsrfCookie,
  clearSessionCookie,
  readCookie,
  SESSION_COOKIE,
  setCsrfCookie,
  setSessionCookie,
  type AuthCookieOptions,
} from './auth.cookies';
// DTO classes are runtime values used by Nest's validation metadata.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import {
  LoginDto,
  RecoveryConfirmDto,
  RecoveryRequestDto,
  RegisterDto,
  VerifyEmailDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Get('csrf')
  csrf(@Res({ passthrough: true }) response: Response): { csrfToken: string } {
    const csrfToken = this.auth.createCsrfToken();
    setCsrfCookie(response, csrfToken, this.cookieOptions());
    return { csrfToken };
  }

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.register(dto, request);
    setCsrfCookie(response, result.csrfToken, this.cookieOptions());
    return result.response;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto, request);
    setSessionCookie(response, result.sessionToken, this.cookieOptions());
    setCsrfCookie(response, result.csrfToken, this.cookieOptions());
    return { user: result.user, csrfToken: result.csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readCookie(request, SESSION_COOKIE);
    await this.auth.logout(token);
    clearSessionCookie(response, this.cookieOptions());
    clearCsrfCookie(response, this.cookieOptions());
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() request: Request) {
    return this.auth.verifyEmail(dto.token, request);
  }

  @Post('recovery')
  @HttpCode(HttpStatus.ACCEPTED)
  async recovery(
    @Body() dto: RecoveryRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.requestRecovery(dto.email, request);
    setCsrfCookie(response, result.csrfToken, this.cookieOptions());
    return result.response;
  }

  @Post('recovery/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmRecovery(
    @Body() dto: RecoveryConfirmDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.confirmRecovery(dto, request);
    clearSessionCookie(response, this.cookieOptions());
    return result;
  }

  private cookieOptions(): AuthCookieOptions {
    return {
      secure: this.env.COOKIE_SECURE,
      domain: this.env.COOKIE_DOMAIN,
      maxAgeMs: this.env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    };
  }
}
