import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

export interface ExpandOptions {
  context?: Record<string, string | undefined>;
  processEnvFallback?: boolean;
  maxDepth?: number;
  maxIterations?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Synchronously expands bash-style variable substitutions:
 *   ${VAR}, $VAR, ${VAR:-default}, ${VAR-default}
 * Includes cycle detection, recursion depth limit, iteration cap, and timeout guards.
 */
export function expandBashVariables(
  value: string,
  options: ExpandOptions = {},
  visited: Set<string> = new Set(),
  depth = 0
): string {
  if (!value || typeof value !== 'string' || !value.includes('$')) {
    return value;
  }

  const maxDepth = options.maxDepth ?? 10;
  if (depth >= maxDepth) {
    return value;
  }

  const maxIterations = options.maxIterations ?? 1000;
  const timeoutMs = options.timeoutMs ?? 5000;
  const startTime = Date.now();
  const context = options.context || {};
  const useProcessEnv = options.processEnvFallback !== false;

  const lookupRaw = (name: string): string | undefined => {
    if (Object.prototype.hasOwnProperty.call(context, name) && context[name] !== undefined) {
      return context[name];
    }
    if (useProcessEnv && process.env[name] !== undefined) {
      return process.env[name];
    }
    return undefined;
  };

  const lookupExpanded = (name: string): string | undefined => {
    if (visited.has(name)) {
      return '';
    }
    const raw = lookupRaw(name);
    if (raw === undefined) return undefined;
    if (!raw.includes('$')) return raw;
    visited.add(name);
    try {
      return expandBashVariables(raw, options, visited, depth + 1);
    } finally {
      visited.delete(name);
    }
  };

  let result = '';
  let i = 0;
  let iterations = 0;

  while (i < value.length) {
    if (options.signal?.aborted) {
      result += value.slice(i);
      break;
    }
    if (++iterations > maxIterations || Date.now() - startTime > timeoutMs) {
      result += value.slice(i);
      break;
    }

    const char = value[i];

    if (char === '\\' && i + 1 < value.length && value[i + 1] === '$') {
      result += '$';
      i += 2;
      continue;
    }

    if (char === '$') {
      const nextChar = value[i + 1];

      if (nextChar === '{') {
        let braceDepth = 1;
        let j = i + 2;
        let innerIterations = 0;
        const maxInner = value.length - j + 10;

        while (
          j < value.length &&
          braceDepth > 0 &&
          ++innerIterations <= maxInner &&
          !options.signal?.aborted &&
          Date.now() - startTime <= timeoutMs
        ) {
          if (value[j] === '\\') {
            j += 2;
            continue;
          }
          if (value[j] === '{') braceDepth++;
          else if (value[j] === '}') braceDepth--;
          j++;
        }

        if (braceDepth === 0) {
          const expr = value.slice(i + 2, j - 1);
          i = j;

          const opMatch = expr.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(:-|-)([\s\S]*)$/);
          if (opMatch) {
            const [, varName, op, defaultExpr] = opMatch;
            const val = lookupExpanded(varName);
            const isEmpty = op === ':-' ? !val : val === undefined;
            result += isEmpty ? expandBashVariables(defaultExpr, options, visited, depth + 1) : (val ?? '');
            continue;
          }

          if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(expr)) {
            result += lookupExpanded(expr) ?? '';
            continue;
          }

          result += '${' + expr + '}';
          continue;
        }
      }

      const bareMatch = value.slice(i + 1).match(/^([a-zA-Z_][a-zA-Z0-9_]*)/);
      if (bareMatch) {
        const varName = bareMatch[1];
        i += 1 + varName.length;
        result += lookupExpanded(varName) ?? '';
        continue;
      }
    }

    result += char;
    i++;
  }

  return result;
}

export interface LoadEnvOptions {
  serverDir: string;
  workspaceRoot: string;
  overrideProcessEnv?: boolean;
  defaultContext?: Record<string, string>;
}

/**
 * Loads `.env` from serverDir (if present) and expands bash variables.
 */
export function loadServerEnvironment(options: LoadEnvOptions): void {
  const envPath = path.join(options.serverDir, '.env');
  const parsed: Record<string, string> = {};

  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    Object.assign(parsed, dotenv.parse(raw));
  }

  const context: Record<string, string> = {
    ...(options.defaultContext || {}),
    ...parsed,
  };

  for (const [key, rawVal] of Object.entries(parsed)) {
    const expanded = expandBashVariables(rawVal, { context });
    context[key] = expanded;
    if (options.overrideProcessEnv || process.env[key] === undefined) {
      process.env[key] = expanded;
    }
  }
}
