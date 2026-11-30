import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { isPrivateOrReservedIp, validateSafeOutboundUrl } from '../src/utils/ssrfGuard.js';
import { writeAtomicFile } from '../src/utils/atomicFile.js';
import { Logger, sanitizeLogData } from '../src/utils/logger.js';
import { runSupervisedCommand } from '../src/utils/processSupervisor.js';
import { resolveSafePath } from '../src/utils/safePath.js';
import { TestResourceTracker } from '../src/testing/testResourceTracker.js';

describe('server reliability & security utilities', () => {
  const tracker = new TestResourceTracker();

  afterEach(async () => {
    await tracker.cleanup();
  });

  it('ssrfGuard blocks private/reserved IPs, dangerous ports, and local hostnames', async () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);

    await expect(validateSafeOutboundUrl('http://127.0.0.1:8080/hook')).rejects.toThrow(/forbidden/i);
    await expect(validateSafeOutboundUrl('http://localhost:3000')).rejects.toThrow(/forbidden/i);
    await expect(validateSafeOutboundUrl('ftp://8.8.8.8/file')).rejects.toThrow(/HTTP/i);
    await expect(validateSafeOutboundUrl('https://8.8.8.8:6379')).rejects.toThrow(/port/i);

    const allowed = await validateSafeOutboundUrl('https://8.8.8.8/dns-query');
    expect(allowed.hostname).toBe('8.8.8.8');
  });

  it('writeAtomicFile serializes concurrent writes and leaves no temp files', async () => {
    const dir = await tracker.createTempDir();
    const target = path.join(dir, 'nested', 'state.json');

    await Promise.all([
      writeAtomicFile(target, '{"step":1}'),
      writeAtomicFile(target, '{"step":2}'),
      writeAtomicFile(target, '{"step":3}'),
    ]);

    const content = await fs.promises.readFile(target, 'utf-8');
    expect(JSON.parse(content)).toHaveProperty('step');

    const files = await fs.promises.readdir(path.dirname(target));
    expect(files).toEqual(['state.json']);
  });

  it('Logger redacts sensitive keys and handles circular objects', () => {
    const circular: Record<string, unknown> = { name: 'ok', apiKey: 'secret-123' };
    circular.self = circular;

    const sanitized = sanitizeLogData(circular) as Record<string, unknown>;
    expect(sanitized.apiKey).toBe('[REDACTED]');
    expect(sanitized.self).toBe('[CIRCULAR]');

    const entries: string[] = [];
    const log = new Logger({
      context: 'TestCtx',
      minLevel: 'DEBUG',
      jsonFormat: true,
      sink: (_lvl, msg) => entries.push(msg),
    });
    log.info('User login', { password: 'pw', userId: 'u1' });
    expect(entries).toHaveLength(1);
    const parsed = JSON.parse(entries[0]);
    expect(parsed.context).toBe('TestCtx');
    expect(parsed.meta.password).toBe('[REDACTED]');
    expect(parsed.meta.userId).toBe('u1');
  });

  it('runSupervisedCommand captures output and enforces timeouts', async () => {
    const ok = await runSupervisedCommand(process.execPath, ['-e', 'console.log("hello")']);
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout.trim()).toBe('hello');
    expect(ok.timedOut).toBe(false);

    const timedOut = await runSupervisedCommand(
      process.execPath,
      ['-e', 'setTimeout(() => {}, 5000)'],
      { timeoutMs: 100 }
    );
    expect(timedOut.timedOut).toBe(true);
  });

  it('resolveSafePath allows valid subpaths and blocks traversal attempts', () => {
    const base = '/tmp/sandbox-root';
    expect(resolveSafePath(base, 'sub/file.txt')).toBe(path.resolve(base, 'sub', 'file.txt'));
    expect(() => resolveSafePath(base, '../etc/passwd')).toThrow(/path traversal/i);
  });
});
