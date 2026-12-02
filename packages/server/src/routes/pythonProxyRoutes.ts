import { Router, type Request, type Response } from 'express';
import type { ServerConfig } from '../config/serverConfig.js';
import { setZeroCacheHeaders } from '../middleware/securityHeaders.js';
import { PythonServiceClient } from '../services/pythonServiceClient.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Proxies `/api/py/*` requests from the Express server to the decoupled
 * Python FastAPI microservice (`packages/python-service`).
 *
 * Keeps the browser talking to a single origin while isolating Python
 * dependencies and runtime failures (returns 503 if the sidecar is offline).
 */
export function createPythonProxyRouter(config: ServerConfig): Router {
  const router = Router();
  const client = new PythonServiceClient(config);

  router.all(
    '/{*splat}',
    asyncHandler(async (req: Request, res: Response) => {
      setZeroCacheHeaders(res);

      if (!config.features.pythonService) {
        res.status(503).json({
          success: false,
          error: {
            code: 'PYTHON_SERVICE_DISABLED',
            message: 'Python microservice integration is disabled.',
          },
        });
        return;
      }

      const forwardPath = `/api/py${req.url === '/' ? '' : req.url}`;

      try {
        const result = await client.forward({
          method: req.method,
          path: forwardPath,
          body: req.body,
        });
        res.status(result.status).type(result.contentType).send(result.body);
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === 'TimeoutError';
        res.status(503).json({
          success: false,
          error: {
            code: isTimeout ? 'PYTHON_SERVICE_TIMEOUT' : 'PYTHON_SERVICE_UNAVAILABLE',
            message: isTimeout
              ? 'Python microservice request timed out.'
              : 'Python microservice is currently unavailable.',
          },
        });
      }
    })
  );

  return router;
}
