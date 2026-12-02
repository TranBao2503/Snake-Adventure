
import { loadBackendEnvironment } from '../src/config/load-env.js';
import { openStorage } from '../src/repositories/storage.js';

loadBackendEnvironment();
let store;

try {
  store = await openStorage({ ...process.env, STORAGE_DRIVER: 'mysql' });
  console.log('MySQL connection and all five application tables are ready.');
} catch (error) {
  console.error('MySQL connection failed.');
  console.error('Error code:', error.code ?? 'UNKNOWN');
  console.error('Message:', error.message);
  process.exitCode = 1;
} finally {
  await store?.close();
}
