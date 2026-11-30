import type { ServerConfig } from '../config/serverConfig.js';
import { validateSafeOutboundUrl } from '../utils/ssrfGuard.js';

export interface PythonProxyResponse {
  status: number;
  contentType: string;
  body: string;
}

/**
 * Lightweight async HTTP client for communicating with the decoupled
 * Python FastAPI microservice (`packages/python-service`).
 */
export class PythonServiceClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly allowPrivateInDev: boolean;

  constructor(config: Pick<ServerConfig, 'pythonServiceUrl' | 'requestTimeoutMs' | 'appEnv'>) {
    this.baseUrl = config.pythonServiceUrl.replace(/\/+$/, '');
    this.timeoutMs = config.requestTimeoutMs;
    this.allowPrivateInDev = config.appEnv !== 'production';
  }

  public async forward(options: {
    method: string;
    path: string;
    body?: unknown;
    headers?: Record<string, string>;
  }): Promise<PythonProxyResponse> {
    const targetUrl = `${this.baseUrl}${options.path.startsWith('/') ? options.path : `/${options.path}`}`;
    await validateSafeOutboundUrl(targetUrl, this.allowPrivateInDev);
    const hasBody =
      options.body !== undefined &&
      options.method !== 'GET' &&
      options.method !== 'HEAD';

    const requestHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (hasBody && !requestHeaders['Content-Type']) {
      requestHeaders['Content-Type'] = 'application/json';
    }

    const res = await fetch(targetUrl, {
      method: options.method,
      headers: requestHeaders,
      body: hasBody
        ? typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const contentType = res.headers.get('content-type') || 'application/json';
    const body = await res.text();
    return { status: res.status, contentType, body };
  }
}
