/**
 * Structured logger with level filtering, correlation IDs, circular reference
 * protection, and automatic redaction of sensitive keys.
 */

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

const LOG_LEVEL_SEVERITY: Record<LogLevel, number> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
};

const SENSITIVE_KEY_PATTERNS = [
  'password',
  'token',
  'secret',
  'pin',
  'key',
  'auth',
  'authorization',
  'cookie',
  'credential',
  'hash',
  'bearer',
  'private',
];

/**
 * Recursively redacts sensitive keys and safely serializes Error instances.
 */
export function sanitizeLogData(data: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof data !== 'object' || data === null) {
    return data;
  }

  if (seen.has(data)) {
    return '[CIRCULAR]';
  }
  seen.add(data);

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeLogData(item, seen));
  }

  if (data instanceof Error) {
    const errObj = data as Error & { code?: unknown; statusCode?: unknown; status?: unknown; cause?: unknown };
    return {
      name: data.name,
      message: data.message,
      code: errObj.code,
      statusCode: errObj.statusCode ?? errObj.status,
      stack: data.stack,
      cause: errObj.cause ? sanitizeLogData(errObj.cause, seen) : undefined,
    };
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEY_PATTERNS.some((pat) => lowerKey.includes(pat))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeLogData(value, seen);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export interface LoggerOptions {
  context?: string;
  defaultMeta?: Record<string, unknown>;
  minLevel?: LogLevel;
  jsonFormat?: boolean;
  sink?: (level: LogLevel, formatted: string) => void;
}

export class Logger {
  private readonly context: string;
  private readonly defaultMeta: Record<string, unknown>;
  private readonly minLevel: LogLevel;
  private readonly isJson: boolean;
  private readonly sink?: (level: LogLevel, formatted: string) => void;

  constructor(options: LoggerOptions = {}) {
    this.context = options.context || 'App';
    this.defaultMeta = options.defaultMeta || {};
    const envLevel = (process.env.LOG_LEVEL || '').toUpperCase() as LogLevel;
    this.minLevel =
      options.minLevel ||
      (envLevel in LOG_LEVEL_SEVERITY ? envLevel : process.env.NODE_ENV === 'test' ? 'WARN' : 'INFO');
    this.isJson = options.jsonFormat ?? process.env.NODE_ENV === 'production';
    this.sink = options.sink;
  }

  public child(context: string, defaultMeta: Record<string, unknown> = {}): Logger {
    return new Logger({
      context: `${this.context}:${context}`,
      defaultMeta: { ...this.defaultMeta, ...defaultMeta },
      minLevel: this.minLevel,
      jsonFormat: this.isJson,
      sink: this.sink,
    });
  }

  public debug(message: string, meta?: Record<string, unknown>): void {
    this.log('DEBUG', message, meta);
  }

  public info(message: string, meta?: Record<string, unknown>): void {
    this.log('INFO', message, meta);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.log('WARN', message, meta);
  }

  public error(message: string, metaOrErr?: unknown): void {
    const meta =
      metaOrErr instanceof Error
        ? { error: metaOrErr }
        : typeof metaOrErr === 'object' && metaOrErr !== null
          ? (metaOrErr as Record<string, unknown>)
          : metaOrErr !== undefined
            ? { detail: metaOrErr }
            : undefined;
    this.log('ERROR', message, meta);
  }

  private log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (LOG_LEVEL_SEVERITY[level] < LOG_LEVEL_SEVERITY[this.minLevel]) {
      return;
    }

    const timestamp = new Date().toISOString();
    const mergedMeta = sanitizeLogData({ ...this.defaultMeta, ...meta }) as Record<string, unknown>;

    const formatted = this.isJson
      ? JSON.stringify({
          timestamp,
          level,
          context: this.context,
          message,
          ...(Object.keys(mergedMeta).length > 0 ? { meta: mergedMeta } : {}),
        })
      : `[${timestamp}] [${level}] [${this.context}] ${message}${
          Object.keys(mergedMeta).length > 0 ? ` ${JSON.stringify(mergedMeta)}` : ''
        }`;

    if (this.sink) {
      this.sink(level, formatted);
      return;
    }

    if (level === 'ERROR') console.error(formatted);
    else if (level === 'WARN') console.warn(formatted);
    else console.log(formatted);
  }
}

export const logger = new Logger();
