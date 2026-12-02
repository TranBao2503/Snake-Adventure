import test from 'node:test';
import assert from 'node:assert/strict';
import './player-session.js';

const { PlayerSession } = globalThis.ClassicPlayer;
const reply = (data) => new Response(JSON.stringify({ data }), { status: 200 });

test('local-file guest play works without any network request', async () => {
  const calls = [];
  const session = new PlayerSession({ localFile: true, fetchImpl: (...args) => { calls.push(args); } });
  assert.equal(await session.restore(), null);
  await session.selectGuest();
  assert.deepEqual(await session.saveRun({}), { saved: false, reason: 'guest' });
  assert.deepEqual(calls, []);
  await assert.rejects(() => session.signIn('Player', 'password'), (error) => error.code === 'SERVER_REQUIRED');
});

test('sign-in sends username and password in a credentialed JSON POST without retaining the password', async () => {
  let request;
  const session = new PlayerSession({ fetchImpl: async (path, options) => {
    request = { path, options };
    return reply({ user: { id: 'player-1', username: 'Bao_Snake' } });
  } });
  await session.signIn('Bao_Snake', 'a long snake passphrase');
  assert.equal(request.path, '/api/v1/auth/login');
  assert.equal(request.options.credentials, 'include');
  assert.deepEqual(JSON.parse(request.options.body), { username: 'Bao_Snake', password: 'a long snake passphrase' });
  assert.equal(session.player.kind, 'account');
  assert.equal(session.player.user.username, 'Bao_Snake');
  assert.equal(JSON.stringify(session.player).includes('passphrase'), false);
});

test('switching to guest revokes the server session and suppresses every score request', async () => {
  const calls = [];
  const session = new PlayerSession({ fetchImpl: async (path) => {
    calls.push(path); return reply({ user: null, canSaveScores: false });
  } });
  session.player = { kind: 'account', user: { id: 'old-player' } };
  await session.selectGuest();
  const result = await session.saveRun({ playerId: 'old-player', mode: 'classic' });
  assert.equal(result.reason, 'guest');
  assert.deepEqual(calls, ['/api/v1/auth/guest']);
});

test('an old profile restore cannot override a newer guest selection', async () => {
  let resolveRestore;
  const session = new PlayerSession({ fetchImpl: (path) => path.endsWith('/me')
    ? new Promise((resolve) => { resolveRestore = resolve; }) : Promise.resolve(reply({ user: null })) });
  const restoring = session.restore();
  await session.selectGuest();
  resolveRestore(reply({ user: { id: 'old-player', username: 'Old' } }));
  await restoring;
  assert.equal(session.player.kind, 'guest');
});

test('unconfigured scores and another captured identity never reach the API', async () => {
  let requests = 0;
  const session = new PlayerSession({ fetchImpl: async () => { requests += 1; } });
  session.player = { kind: 'account', user: { id: 'current-player' } };
  assert.equal((await session.saveRun({ playerId: 'previous-player' })).reason, 'player_changed');
  assert.equal((await session.saveRun({ playerId: 'current-player', mode: 'classic', rulesVersion: 'draft-v1' })).reason, 'scoring_not_configured');
  assert.equal(requests, 0);
});

test('Hunt submission strips client score fields and preserves the run rules version', async () => {
  let body;
  const session = new PlayerSession({ fetchImpl: async (path, options) => {
    assert.equal(path, '/api/v1/scores'); body = JSON.parse(options.body); return reply({ saved: true });
  } });
  session.player = { kind: 'account', user: { id: 'player' } };
  session.rules = { scoringConfigured: { hunt: true }, version: 'new-version' };
  await session.saveRun({
    playerId: 'player', runId: 'run-1', mode: 'hunt', rulesVersion: 'captured-version', activeDurationMs: 5000, endReason: 'completed',
    levelResults: [{ levelId: 'stage-1', activeDurationMs: 5000, enteredPortal: true, preyCaught: { mouse: 1 }, score: 99999, foodScore: 99999 }],
  });
  assert.equal(body.rulesVersion, 'captured-version');
  assert.equal('playerId' in body, false);
  assert.equal('score' in body.levelResults[0], false);
  assert.equal('foodScore' in body.levelResults[0], false);
});

test('registration sends exactly two fields and uses its authenticated response directly', async () => {
  const session = new PlayerSession({ fetchImpl: async (path, options) => {
    assert.equal(path, '/api/v1/auth/register');
    assert.deepEqual(JSON.parse(options.body), { username: 'New_Player', password: 'a long snake passphrase' });
    return reply({ user: { id: 'new-player', username: 'New_Player' }, canSaveScores: true });
  } });
  await session.signIn('New_Player', 'a long snake passphrase', 'register');
  assert.equal(session.player.user.id, 'new-player');
});

test('an expired restored session clears the cached account and blocks score requests', async () => {
  const calls = [];
  const session = new PlayerSession({ fetchImpl: async (path) => {
    calls.push(path);
    return new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Please sign in.' } }), { status: 401 });
  } });
  session.player = { kind: 'account', user: { id: 'old-player' } };
  assert.equal(await session.restore(), null);
  assert.equal((await session.saveRun({ playerId: 'old-player' })).saved, false);
  assert.deepEqual(calls, ['/api/v1/auth/me']);
});
