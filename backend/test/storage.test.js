import test from 'node:test';
import assert from 'node:assert/strict';
import { openStorage } from '../src/repositories/storage.js';

test('memory storage must be explicitly selected and reports that it is not a database', async () => {
  const store = await openStorage({ STORAGE_DRIVER: 'memory' });
  assert.equal(store.storage.name, 'memory');
  assert.equal(await store.storage.check(), false);
  assert.ok(store.repositories.users);
  await store.close();
});

test('startup never silently falls back to memory for invalid or missing MySQL configuration', async () => {
  await assert.rejects(() => openStorage({}), /DB_NAME is required/);
  await assert.rejects(() => openStorage({ STORAGE_DRIVER: 'invalid' }), /STORAGE_DRIVER/);
});
