import type { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Wraps async Express route handlers so rejected promises forward cleanly
 * to the centralized errorHandler middleware.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
