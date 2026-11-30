import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Hermetic lifecycle manager for server-side Vitest suites.
 * Tracks temp files, temp directories, child processes, timers, and custom
 * teardown callbacks so tests never leak resources on pass, failure, or abort.
 */
export class TestResourceTracker {
  private readonly files = new Set<string>();
  private readonly directories = new Set<string>();
  private readonly processes = new Set<ChildProcess>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly cleanups: Array<() => void | Promise<void>> = [];

  public async createTempDir(prefix = 'bp-test-'): Promise<string> {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), prefix));
    this.directories.add(dir);
    return dir;
  }

  public trackFile(filePath: string): string {
    const resolved = path.resolve(filePath);
    this.files.add(resolved);
    return resolved;
  }

  public trackDirectory(dirPath: string): string {
    const resolved = path.resolve(dirPath);
    this.directories.add(resolved);
    return resolved;
  }

  public trackProcess(child: ChildProcess): ChildProcess {
    this.processes.add(child);
    return child;
  }

  public trackTimer(timer: ReturnType<typeof setTimeout>): ReturnType<typeof setTimeout> {
    this.timers.add(timer);
    return timer;
  }

  public onCleanup(fn: () => void | Promise<void>): void {
    this.cleanups.push(fn);
  }

  public async cleanup(): Promise<void> {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();

    for (const child of this.processes) {
      if (child.exitCode === null && !child.killed) {
        try {
          child.kill('SIGTERM');
        } catch {
          // Ignore kill errors
        }
      }
    }
    this.processes.clear();

    for (const fn of this.cleanups.splice(0).reverse()) {
      try {
        await fn();
      } catch {
        // Continue cleanup of remaining resources
      }
    }

    for (const file of this.files) {
      try {
        await fs.promises.rm(file, { force: true });
      } catch {
        // Ignore cleanup error
      }
    }
    this.files.clear();

    for (const dir of this.directories) {
      try {
        await fs.promises.rm(dir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup error
      }
    }
    this.directories.clear();
  }
}
