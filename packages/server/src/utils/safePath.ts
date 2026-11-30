import path from 'node:path';

/**
 * Resolves a user-supplied relative path safely within baseDir.
 * Throws if path traversal (`..` or escaping baseDir) is attempted.
 */
export function resolveSafePath(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, targetPath);

  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    const err = new Error('Forbidden: path traversal detected') as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }

  return resolvedTarget;
}
