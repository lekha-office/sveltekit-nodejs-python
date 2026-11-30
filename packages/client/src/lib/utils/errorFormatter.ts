import { stripHtml } from '@boilerplate/shared-lib';

export interface FormattedError {
  summary: string;
  details?: string;
  status?: number;
}

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request',
  401: 'Authentication required',
  403: 'Access forbidden',
  404: 'Resource not found',
  429: 'Too many requests. Please wait a moment.',
  500: 'Internal server error',
  502: 'Bad gateway — upstream service error',
  503: 'Service temporarily unavailable',
  504: 'Gateway timeout — request took too long',
};

export function stripHtmlNoise(raw: string): string {
  return stripHtml(raw).slice(0, 500);
}

export function formatHttpError(status: number, rawMessage?: string): FormattedError {
  const summary = STATUS_MESSAGES[status] || `Request failed (HTTP ${status})`;
  const cleaned = rawMessage ? stripHtmlNoise(rawMessage) : '';
  return {
    summary,
    details: cleaned && cleaned !== summary ? cleaned : undefined,
    status,
  };
}
