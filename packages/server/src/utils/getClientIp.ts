import net from 'node:net';
import type { Request } from 'express';

/**
 * Resolves the real client IP address from proxy headers (`X-Forwarded-For`,
 * `X-Real-IP`) when `trustProxy` is enabled, falling back to `req.ip` / socket address.
 */
export function getClientIp(req: Pick<Request, 'headers' | 'ip' | 'socket'>, trustProxy = true): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const rawXff = Array.isArray(xff) ? xff[0] : xff;
    if (typeof rawXff === 'string' && rawXff.trim()) {
      const firstIp = rawXff.split(',')[0].trim();
      if (net.isIP(firstIp)) return firstIp;
    }

    const xRealIp = req.headers['x-real-ip'];
    const rawReal = Array.isArray(xRealIp) ? xRealIp[0] : xRealIp;
    if (typeof rawReal === 'string' && net.isIP(rawReal.trim())) {
      return rawReal.trim();
    }
  }

  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}
