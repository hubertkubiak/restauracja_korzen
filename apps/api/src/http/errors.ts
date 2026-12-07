import { type ErrorRequestHandler, type RequestHandler } from 'express';
import { ZodError } from 'zod';
import { ErrorCode, type ApiErrorBody } from '@korzen/contracts';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what = 'Resource') =>
  new AppError(404, ErrorCode.NOT_FOUND, `${what} not found`);
export const badRequest = (code: ErrorCode, message: string, details?: unknown) =>
  new AppError(400, code, message, details);
export const conflict = (code: ErrorCode, message: string, details?: unknown) =>
  new AppError(409, code, message, details);
export const forbidden = (message = 'Forbidden') => new AppError(403, ErrorCode.FORBIDDEN, message);
export const unauthorized = () => new AppError(401, ErrorCode.UNAUTHORIZED, 'Not authenticated');

export const notFoundHandler: RequestHandler = (_req, res) => {
  const body: ApiErrorBody = { error: { code: ErrorCode.NOT_FOUND, message: 'Route not found' } };
  res.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiErrorBody = {
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.status).json(body);
    return;
  }
  if (err instanceof ZodError) {
    const body: ApiErrorBody = {
      error: {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Invalid request',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    };
    res.status(400).json(body);
    return;
  }
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large') {
    res
      .status(413)
      .json({ error: { code: ErrorCode.VALIDATION_ERROR, message: 'Payload too large' } });
    return;
  }
  req.log?.error({ err }, 'Unhandled error');
  const body: ApiErrorBody = {
    error: { code: ErrorCode.INTERNAL, message: 'Internal server error' },
  };
  res.status(500).json(body);
};
