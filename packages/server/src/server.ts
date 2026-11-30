import { loadServerConfig, validateServerConfig } from './config/serverConfig.js';
import { createDatabaseClient } from './db/index.js';
import { UserRepository } from './repositories/userRepository.js';
import { NotesRepository } from './repositories/notesRepository.js';
import { createApp } from './app.js';
import { EnvValidator } from './config/envValidate.js';
import { logger } from './utils/logger.js';
import { shutdownCoordinator } from './utils/shutdown.js';

async function seedDemoData(
  userRepo: UserRepository,
  notesRepo: NotesRepository,
  demoAccount: { email: string; password: string }
): Promise<void> {
  let demoUser = userRepo.findByEmail(demoAccount.email);
  if (!demoUser) {
    const created = await userRepo.createUser({
      email: demoAccount.email,
      displayName: 'Demo User',
      password: demoAccount.password,
      role: 'user',
    });
    const existingNotes = notesRepo.listByUser(created.id);
    if (existingNotes.length === 0) {
      notesRepo.upsert({
        userId: created.id,
        title: 'Welcome to Offline-First SvelteKit PWA',
        content:
          'Try turning off your network in DevTools! You can create, toggle, and delete notes offline, and they will sync automatically when you reconnect.',
        completed: false,
      });
      notesRepo.upsert({
        userId: created.id,
        title: 'Server Config Single Source of Truth',
        content:
          'This client fetches runtime config from GET /app-config without bundling any .env secrets.',
        completed: true,
      });
    }
  }
}

async function main(): Promise<void> {
  new EnvValidator().assertValid(process.env);
  const config = loadServerConfig();
  validateServerConfig(config);

  const dbClient = createDatabaseClient({
    databaseUrl: config.databaseUrl,
    busyTimeoutMs: config.sqliteBusyTimeoutMs,
    synchronous: config.sqliteSynchronous,
  });

  const userRepo = new UserRepository(dbClient.db);
  const notesRepo = new NotesRepository(dbClient.db);
  await seedDemoData(userRepo, notesRepo, config.demoAccount);

  const app = createApp(config, dbClient);
  const server = app.listen(config.port, config.host, () => {
    logger.info(`${config.appName} (${config.appEnv}) listening`, {
      host: config.host,
      port: config.port,
    });
  });

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    void shutdownCoordinator.trigger(signal, {
      server,
      timeoutMs: config.shutdownTimeoutMs,
      onFlush: () => dbClient.flush(),
      onClose: () => dbClient.close(),
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
