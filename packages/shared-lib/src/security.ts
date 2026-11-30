/**
 * Zero-Leak Secret Policy utilities.
 * Ensures public API payloads (such as GET /app-config) never expose
 * environment secrets, API keys, passwords, or private tokens.
 */

export const SENSITIVE_KEY_PATTERN = /(?:secret|password|passwd|api_?key|private_?key|token|auth_?header|credential)/i;

/**
 * Recursively validates that an object contains no sensitive property names.
 * Throws an Error if any forbidden key pattern is detected.
 */
export function assertNoSensitiveKeys(obj: unknown, path = 'root', maxDepth = 8): void {
  if (maxDepth <= 0 || obj === null || typeof obj !== 'object') {
    return;
  }

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      assertNoSensitiveKeys(obj[i], `${path}[${i}]`, maxDepth - 1);
    }
    return;
  }

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      throw new Error(`Security Violation: Sensitive key '${path}.${key}' detected in public output`);
    }
    if (value !== null && typeof value === 'object') {
      assertNoSensitiveKeys(value, `${path}.${key}`, maxDepth - 1);
    }
  }
}
