import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { harness, signIn, configuredRules } from './helpers.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';

const account = { username: 'New_Player', password: 'a long snake passphrase' };
const classicRun = () => ({
  runId: randomUUID(), mode: 'classic', rulesVersion: 'test-v1',
  foodEaten: 3, activeDurationMs: 30000, endReason: 'collision',
});

test('registration only needs username and password and signs the new account in', async (t) => {
  const repositories = createMemoryRepositories();
  const api = await harness(t, { repositories });
  const response = await api.request('/auth/register', { method: 'POST', body: account });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.canSaveScores, true);
  assert.deepEqual(Object.keys(response.body.data.user).sort(), ['createdAt', 'id', 'username']);
  assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  const profile = await api.request('/auth/me', { cookie });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.user.id, response.body.data.user.id);
  assert.equal(profile.body.data.canSaveScores, true);
  const stored = await repositories.users.findByUsername(account.username);
  assert.notEqual(stored.passwordHash, account.password);
  assert.match(stored.passwordHash, /^scrypt\$/);
  assert.equal(JSON.stringify(response.body).includes(stored.passwordHash), false);
});

test('registration validates conventional username and password limits without extra required fields', async (t) => {
  const api = await harness(t);
  const invalidBodies = [
    {}, { ...account, username: 'ab' }, { ...account, username: 'a'.repeat(31) },
    { ...account, username: '<script>' }, { ...account, username: 'With Space' },
    { ...account, password: 'short' }, { ...account, password: 'x'.repeat(14) },
    { ...account, password: 'x'.repeat(129) }, { ...account, password: 123 },
    { ...account, email: 'unneeded@example.com' },
  ];
  for (const body of invalidBodies) {
    const response = await api.request('/auth/register', { method: 'POST', body });
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  }
  const valid = await api.request('/auth/register', {
    method: 'POST', body: { username: 'abc', password: ' tiếng Việt và dấu cách ' },
  });
  assert.equal(valid.status, 201);
});

test('concurrent case variants can create only one password account', async (t) => {
  const api = await harness(t);
  const results = await Promise.all(['New_Player', 'new_player', 'NEW_PLAYER'].map((username) =>
    api.request('/auth/register', { method: 'POST', body: { ...account, username } })));
  assert.deepEqual(results.map((response) => response.status).sort(), [201, 409, 409]);
  const response = await api.request('/auth/login', { method: 'POST', body: { ...account, username: 'new_player' } });
  assert.equal(response.status, 200);
});

test('the retired name-only endpoint cannot create an identity or bypass a password', async (t) => {
  const repositories = createMemoryRepositories();
  const api = await harness(t, { repositories });
  const response = await api.request('/auth/player', { method: 'POST', body: { username: account.username } });
  assert.equal(response.status, 410);
  assert.equal(response.body.error.code, 'PASSWORD_REQUIRED');
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(await repositories.users.findByUsername(account.username), null);
});

test('old name-only profiles and sessions cannot log in, claim a password or save scores', async (t) => {
  const repositories = createMemoryRepositories();
  const createdAt = new Date().toISOString();
  const oldUser = await repositories.users.create({ username: account.username, passwordHash: null, createdAt });
  const token = randomBytes(32).toString('hex');
  await repositories.sessions.create({
    tokenHash: createHash('sha256').update(token).digest('hex'), userId: oldUser.id,
    createdAt, expiresAt: new Date(Date.now() + 60000).toISOString(),
  });
  const api = await harness(t, { repositories, rules: configuredRules() });
  const cookie = `snake_session=${token}`;
  assert.equal((await api.request('/auth/me', { cookie })).status, 401);
  assert.equal((await api.request('/scores', { method: 'POST', body: classicRun(), cookie })).status, 401);
  assert.equal((await api.request('/auth/register', { method: 'POST', body: account })).status, 409);
  const login = await api.request('/auth/login', { method: 'POST', body: account });
  assert.equal(login.status, 401);
  assert.equal(login.body.error.code, 'INVALID_CREDENTIALS');
  const unchanged = await repositories.users.findByUsername(account.username);
  assert.equal(unchanged.passwordHash, null);
});

test('guest play creates no score identity and switching to guest revokes a valid login', async (t) => {
  const api = await harness(t, { rules: configuredRules() });
  const anonymous = await api.request('/auth/guest', { method: 'POST', body: {} });
  assert.deepEqual(anonymous.body.data, { user: null, canSaveScores: false });
  const player = await signIn(api);
  const guest = await api.request('/auth/guest', { method: 'POST', body: {}, cookie: player.cookie });
  assert.equal(guest.status, 200);
  assert.match(guest.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  for (const cookie of [undefined, player.cookie]) {
    assert.equal((await api.request('/scores', { method: 'POST', body: classicRun(), cookie })).status, 401);
    assert.equal((await api.request('/me/scores', { cookie })).status, 401);
  }
  assert.deepEqual((await api.request('/leaderboard?mode=classic')).body.data.items, []);
});

test('registering a different account rotates the cookie and keeps score ownership separate', async (t) => {
  const api = await harness(t, { rules: configuredRules() });
  const first = await signIn(api);
  const saved = await api.request('/scores', { method: 'POST', body: classicRun(), cookie: first.cookie });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.data.run.score, 30);
  const second = await api.request('/auth/register', { method: 'POST', cookie: first.cookie, body: account });
  const cookie = second.headers.get('set-cookie').split(';')[0];
  assert.equal((await api.request('/auth/me', { cookie: first.cookie })).status, 401);
  assert.deepEqual((await api.request('/me/records', { cookie })).body.data, { classic: null, hunt: null });
  const returned = await api.request('/auth/login', {
    method: 'POST', cookie, body: { username: 'player_one', password: 'snake-test-pass' },
  });
  const restored = returned.headers.get('set-cookie').split(';')[0];
  assert.equal((await api.request('/me/records', { cookie: restored })).body.data.classic.score, 30);
  assert.equal((await api.request('/auth/me', { cookie })).status, 401);
});

test('Hunt scores from password accounts are recomputed and saved only to their signed-in identity', async (t) => {
  const api = await harness(t);
  const player = await signIn(api);
  const config = (await api.request('/game-config')).body.data;
  const body = {
    runId: randomUUID(), mode: 'hunt', rulesVersion: config.version, activeDurationMs: 70000, endReason: 'collision',
    levelResults: [{ levelId: 'hunt-meadow', activeDurationMs: 70000, enteredPortal: true, preyCaught: { mouse: 20 } }],
  };
  const saved = await api.request('/scores', { method: 'POST', cookie: player.cookie, body });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.data.run.score, 2900);
  assert.deepEqual(saved.body.data.leaderboard, { limit: 10, qualified: true, rank: 1 });
  const forged = await api.request('/scores', { method: 'POST', cookie: player.cookie, body: { ...body, userId: 'someone-else' } });
  assert.equal(forged.status, 400);
  assert.equal((await api.request('/me/scores?mode=hunt', { cookie: player.cookie })).body.data.pagination.total, 1);
});
