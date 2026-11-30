import type { ApiResponse } from '@boilerplate/shared-lib';
import { authFetch } from './authFetch.js';

export interface SafeApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

/**
 * Safely parses JSON from a Response without throwing SyntaxError on HTML or empty bodies.
 */
export async function safeJson<T = unknown>(res: Response, fallback: T | null = null): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text || !text.trim()) {
      return fallback;
    }
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/**
 * Extracts a user-friendly error message from an unknown error value.
 */
export function extractErrorMessage(err: unknown, fallback = 'Unexpected error occurred'): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const errObj = err as { name?: string; message?: string };
    if (errObj.name === 'AbortError' || errObj.name === 'TimeoutError') {
      return 'Request timed out or was cancelled.';
    }
    if (typeof errObj.message === 'string') {
      if (
        errObj.message.includes('Failed to fetch') ||
        errObj.message.includes('NetworkError') ||
        errObj.message.includes('502') ||
        errObj.message.includes('503') ||
        errObj.message.includes('504')
      ) {
        return 'Network unavailable. Please check your connection and try again.';
      }
      return errObj.message;
    }
  }
  return fallback;
}

/**
 * Non-throwing wrapper around `authFetch()` that normalizes HTTP, JSON-parse,
 * and network errors into a predictable `SafeApiResult<T>`.
 */
export async function safeAuthFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<SafeApiResult<T>> {
  try {
    const response = await authFetch(url, options);
    const parsed = await safeJson<ApiResponse<T>>(response);

    if (response.ok) {
      const data =
        parsed && typeof parsed === 'object' && 'data' in parsed
          ? (parsed.data ?? null)
          : ((parsed as unknown as T | null) ?? null);
      return {
        ok: true,
        status: response.status,
        data,
        error: null,
      };
    }

    const message = parsed?.error?.message || `HTTP ${response.status}: Request failed`;
    return {
      ok: false,
      status: response.status,
      data: null,
      error: message,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: extractErrorMessage(err, 'Network connection failure'),
    };
  }
}
