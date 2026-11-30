/**
 * Reusable Lifecycle & Teardown Manager for standalone test scripts and runners.
 * Tracks servers, child processes, temp directories/files, and custom callbacks,
 * ensuring clean teardown on completion, failure, or SIGINT/SIGTERM/SIGHUP.
 */

import fs from 'node:fs';

export class TestLifecycleManager {
  /** @param {string} [suiteName='TestSuite'] */
  constructor(suiteName = 'TestSuite') {
    this.suiteName = suiteName;
    this.trackedServers = new Set();
    this.trackedProcesses = new Set();
    this.trackedDirs = new Set();
    this.trackedFiles = new Set();
    this.trackedCleanupFns = [];
    this.isCleaningUp = false;
    this.hasCleanedUp = false;
    this.signalRegistered = false;
  }

  trackServer(server) {
    if (server) this.trackedServers.add(server);
    return server;
  }

  trackProcess(child) {
    if (child) this.trackedProcesses.add(child);
    return child;
  }

  trackDir(dirPath) {
    if (dirPath && typeof dirPath === 'string') this.trackedDirs.add(dirPath);
    return dirPath;
  }

  trackFile(filePath) {
    if (filePath && typeof filePath === 'string') this.trackedFiles.add(filePath);
    return filePath;
  }

  trackCleanup(fn) {
    if (typeof fn === 'function') this.trackedCleanupFns.push(fn);
  }

  registerSignalHandlers() {
    if (this.signalRegistered) return;
    this.signalRegistered = true;

    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      process.once(sig, async () => {
        await this.cleanup();
        process.exit(0);
      });
    }
  }

  async cleanup() {
    if (this.isCleaningUp || this.hasCleanedUp) return;
    this.isCleaningUp = true;

    try {
      for (const child of this.trackedProcesses) {
        if (child && child.exitCode === null && !child.killed) {
          try {
            child.kill('SIGTERM');
          } catch {
            // Ignore kill error
          }
        }
      }
      this.trackedProcesses.clear();

      for (const server of this.trackedServers) {
        if (server && typeof server.close === 'function') {
          await new Promise((resolve) => {
            try {
              server.close(() => resolve());
            } catch {
              resolve();
            }
          });
        }
      }
      this.trackedServers.clear();

      for (const fn of this.trackedCleanupFns.splice(0).reverse()) {
        try {
          await fn();
        } catch {
          // Continue cleanup
        }
      }

      for (const file of this.trackedFiles) {
        try {
          await fs.promises.rm(file, { force: true });
        } catch {
          // Ignore
        }
      }
      this.trackedFiles.clear();

      for (const dir of this.trackedDirs) {
        try {
          await fs.promises.rm(dir, { recursive: true, force: true });
        } catch {
          // Ignore
        }
      }
      this.trackedDirs.clear();
    } finally {
      this.isCleaningUp = false;
      this.hasCleanedUp = true;
    }
  }
}
