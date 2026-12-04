import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';

type ErrorBody = {
  error: {
    code: string;
    message: string;
    requestId: string;
    scope?: string;
    retryAfterSeconds?: number;
  };
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred.';
    let scope: string | undefined;
    let retryAfterSeconds: number | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (exceptionResponse && typeof exceptionResponse === 'object') {
        const body = exceptionResponse as Record<string, unknown>;
        if (typeof body.code === 'string') {
          code = body.code;
        }
        if (typeof body.message === 'string') {
          message = body.message;
        } else if (Array.isArray(body.message)) {
          code = 'VALIDATION_ERROR';
          message = 'The request contains invalid fields.';
        }
        if (typeof body.scope === 'string') {
          scope = body.scope;
        }
        if (
          typeof body.retryAfterSeconds === 'number' &&
          Number.isInteger(body.retryAfterSeconds) &&
          body.retryAfterSeconds > 0
        ) {
          retryAfterSeconds = body.retryAfterSeconds;
        }
      }

      if (code === 'INTERNAL_ERROR' && status < 500) {
        code = defaultCodeForStatus(status);
      }
    }

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed with ${status} [${request.requestId}]`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ErrorBody = {
      error: {
        code,
        message,
        requestId: request.requestId ?? 'unavailable',
        ...(scope ? { scope } : {}),
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      },
    };

    if (retryAfterSeconds !== undefined) {
      response.setHeader('Retry-After', String(retryAfterSeconds));
    }

    response.status(status).json(body);
  }
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return 'BAD_REQUEST';
    case HttpStatus.UNAUTHORIZED:
      return 'UNAUTHORIZED';
    case HttpStatus.FORBIDDEN:
      return 'FORBIDDEN';
    case HttpStatus.NOT_FOUND:
      return 'NOT_FOUND';
    case HttpStatus.CONFLICT:
      return 'CONFLICT';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'RATE_LIMITED';
    default:
      return 'REQUEST_FAILED';
  }
}
