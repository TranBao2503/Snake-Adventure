import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function loadBackendEnvironment() {
  // Resolve configuration from the backend folder, regardless of the launch directory.
  const path = fileURLToPath(new URL('../../.env', import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
