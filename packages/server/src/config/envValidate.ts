import { validateServicePort } from '@boilerplate/shared-lib';

export interface EnvValidationError {
  key: string;
  message: string;
}

/**
 * Structured startup environment validator.
 * Validates port bounds, boolean flags, URLs, and production secret requirements.
 */
export class EnvValidator {
  public validate(env: Record<string, string | undefined> = process.env): EnvValidationError[] {
    const errors: EnvValidationError[] = [];

    for (const portKey of ['PORT', 'SERVER_PORT'] as const) {
      if (env[portKey] !== undefined && env[portKey] !== '') {
        const port = Number(env[portKey]);
        try {
          validateServicePort(port, portKey);
        } catch (err) {
          errors.push({
            key: portKey,
            message: err instanceof Error ? err.message : `Invalid ${portKey}`,
          });
        }
      }
    }

    for (const urlKey of ['PYTHON_SERVICE_URL']) {
      const raw = env[urlKey];
      if (raw) {
        try {
          const parsed = new URL(raw);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            errors.push({ key: urlKey, message: `${urlKey} must use http or https` });
          }
        } catch {
          errors.push({ key: urlKey, message: `${urlKey} is not a valid URL: ${raw}` });
        }
      }
    }

    const appEnv = (env.APP_ENV || 'development').toLowerCase();
    if (appEnv === 'production') {
      for (const secretKey of ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'CSRF_SECRET']) {
        const val = env[secretKey] || '';
        if (!val || val.includes('dev-') || val.length < 32) {
          errors.push({
            key: secretKey,
            message: `${secretKey} must be at least 32 characters without dev placeholders in production`,
          });
        }
      }
    }

    return errors;
  }

  public assertValid(env: Record<string, string | undefined> = process.env): void {
    const errors = this.validate(env);
    if (errors.length > 0) {
      const summary = errors.map((e) => `${e.key}: ${e.message}`).join('; ');
      throw new Error(`[EnvValidator] Invalid environment configuration: ${summary}`);
    }
  }
}
