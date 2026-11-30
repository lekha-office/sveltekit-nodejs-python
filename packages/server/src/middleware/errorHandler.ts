import crypto from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { logger } from '../utils/logger.js';

export function correlationIdMiddleware(): RequestHandler {
  return (req, res, next) => {
    const incoming = req.headers['x-correlation-id'];
    const id = typeof incoming === 'string' && incoming.trim() ? incoming.trim() : crypto.randomUUID();
    res.setHeader('X-Correlation-Id', id);
    next();
  };
}

export function requestTimeout(timeoutMs: number): RequestHandler {
  return (_req, res, next) => {
    res.setTimeout(timeoutMs, () => {
      if (!res.headersSent) {
        res.status(408).json({
          success: false,
          error: { code: 'REQUEST_TIMEOUT', message: 'Request timed out' },
        });
      }
    });
    next();
  };
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Endpoint not found' },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const statusCode = typeof err?.statusCode === 'number' ? err.statusCode : 500;
  const code = typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR';
  const message =
    statusCode >= 500 && process.env.APP_ENV === 'production'
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      error: err,
      correlationId: res.getHeader('X-Correlation-Id'),
    });
  }

  if (!res.headersSent) {
    res.status(statusCode).json({
      success: false,
      error: { code, message },
    });
  }
};
