import { createApp } from './app.js';
import { readEnvironment } from './config/environment.js';
import { loadBackendEnvironment } from './config/load-env.js';
import { openStorage } from './repositories/storage.js';

loadBackendEnvironment();
const config = readEnvironment();
const store = await openStorage().catch((error) => { console.error(error.message); process.exit(1); });

const app = createApp({ config, repositories: store.repositories, storage: store.storage });
const server = app.listen(config.port, config.host, () => {
  console.log(`Snake Adventure API: http://${config.host}:${config.port}/api/v1`);
  console.log(store.storage.name === 'mysql'
    ? `Storage: MySQL (${process.env.DB_NAME} @ ${process.env.DB_HOST ?? '127.0.0.1'}:${process.env.DB_PORT ?? 3306}).`
    : 'Storage: temporary memory. No database connection is configured.');
});

server.on('error', (error) => {
  console.error(`Unable to start the backend: ${error.message}`);
  void store.close();
  process.exitCode = 1;
});

function shutdown() {
  server.close(async () => {
    await store.close().catch(() => {});
    process.exitCode = 0;
  });
  server.closeIdleConnections();
  const deadline = setTimeout(() => server.closeAllConnections(), 5000);
  deadline.unref();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
