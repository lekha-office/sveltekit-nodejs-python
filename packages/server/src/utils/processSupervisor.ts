import { spawn } from 'node:child_process';

export interface RunCommandOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  maxOutputBytes?: number;
  signal?: AbortSignal;
}

export interface RunCommandResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  aborted: boolean;
}

/**
 * Bounded child-process runner with output size caps, timeout enforcement,
 * AbortSignal cancellation, and clean SIGTERM -> SIGKILL termination.
 */
export async function runSupervisedCommand(
  command: string,
  args: string[] = [],
  options: RunCommandOptions = {}
): Promise<RunCommandResult> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const maxOutputBytes = options.maxOutputBytes ?? 1024 * 1024;

  if (options.signal?.aborted) {
    return {
      exitCode: null,
      signal: null,
      stdout: '',
      stderr: 'Aborted before start',
      timedOut: false,
      aborted: true,
    };
  }

  return new Promise<RunCommandResult>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ? { ...process.env, ...options.env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutLen = 0;
    let stderrLen = 0;
    let timedOut = false;
    let aborted = false;
    let settled = false;

    const killChild = () => {
      if (!child.killed && child.exitCode === null) {
        child.kill('SIGTERM');
        const forceTimer = setTimeout(() => {
          if (!child.killed && child.exitCode === null) {
            child.kill('SIGKILL');
          }
        }, 1000);
        forceTimer.unref();
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killChild();
    }, timeoutMs);
    timer.unref();

    const onAbort = () => {
      aborted = true;
      killChild();
    };
    options.signal?.addEventListener('abort', onAbort, { once: true });

    const cleanup = () => {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdoutLen < maxOutputBytes) {
        const slice = chunk.subarray(0, maxOutputBytes - stdoutLen);
        stdoutChunks.push(slice);
        stdoutLen += slice.length;
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderrLen < maxOutputBytes) {
        const slice = chunk.subarray(0, maxOutputBytes - stderrLen);
        stderrChunks.push(slice);
        stderrLen += slice.length;
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    });

    child.on('close', (exitCode, signal) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        exitCode,
        signal,
        stdout: Buffer.concat(stdoutChunks).toString('utf-8'),
        stderr: Buffer.concat(stderrChunks).toString('utf-8'),
        timedOut,
        aborted,
      });
    });
  });
}
