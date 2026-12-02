import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, scryptSync } from 'node:crypto';
import { hashPassword, verifyPassword } from '../src/core/passwords.js';

test('password hashes have independent salts and accept only the original password', async () => {
  const password = 'a long snake passphrase';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('wrong passphrase', first), false);
  assert.equal(await verifyPassword('x', null), false);
  assert.equal(await verifyPassword('x', 'scrypt$broken'), false);
  assert.equal(await verifyPassword('x', `${first}$extra`), false);
});

test('existing scrypt password accounts remain valid after the hashing upgrade', async () => {
  const password = 'old-pass';
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64, { N: 65536, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }).toString('hex');
  assert.equal(await verifyPassword(password, `scrypt$${salt}$${hash}`), true);
});
