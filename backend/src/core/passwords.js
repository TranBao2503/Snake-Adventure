import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const options = { N: 65536, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(password, salt, 64, options);
  return `scrypt$${options.N}$${options.r}$${options.p}$${salt}$${hash.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
  if (typeof encoded !== 'string') return false;
  const parts = encoded.split('$');
  const legacy = parts.length === 3;
  const [algorithm] = parts;
  const [salt, expectedHex] = legacy ? parts.slice(1) : parts.slice(4);
  if (algorithm !== 'scrypt' || (!legacy && (parts.length !== 6 || parts[1] !== '65536' || parts[2] !== '8' || parts[3] !== '2'))
    || !/^[a-f0-9]{32}$/.test(salt ?? '') || !/^[a-f0-9]{128}$/.test(expectedHex ?? '')) {
    return false;
  }
  // Existing password accounts keep working with the original cost parameters.
  const actual = await deriveKey(password, salt, 64, legacy ? { ...options, p: 1 } : options);
  return timingSafeEqual(actual, Buffer.from(expectedHex, 'hex'));
}
