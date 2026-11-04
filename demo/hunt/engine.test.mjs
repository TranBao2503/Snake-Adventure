import test from 'node:test';
import assert from 'node:assert/strict';
import '../classic/engine.js';
import '../../shared/hunt-rules.js';
import './levels.js';
import './engine.js';
import { calculateSubmission } from '../../backend/src/modules/scores/service.js';
import { randomUUID } from 'node:crypto';

const { HuntGame } = globalThis.HuntSnake;

function onePreyRules() {
  const rules = structuredClone(globalThis.HuntRules);
  rules.levels = [{ ...rules.levels[0], preyCounts: { mouse: 1 } }];
  return rules;
}

function catchLastPrey(game) {
  game.prey = [{ id: 'last', type: 'mouse', x: game.snake[0].x + 1, y: game.snake[0].y }];
  game.caught = { ...game.level.preyCounts, mouse: game.level.preyCounts.mouse - 1 };
  game.tick();
}

function catchNextPrey(game) {
  const headX = Math.max(4, game.initialLength);
  game.movement.snake = Array.from({ length: game.initialLength }, (_, index) => ({ x: headX - index, y: 4 }));
  game.movement.direction = 'right';
  game.movement.turns = [];
  const prey = game.prey[0];
  Object.assign(prey, { x: headX + 1, y: 4 });
  game.tick();
  return prey.type;
}

test('both stages begin with one or two prey on distinct free cells', () => {
  for (const random of [() => 0, () => .5, () => 1]) {
    const game = new HuntGame({ random });
    for (let level = 0; level < 2; level += 1) {
      assert.equal(game.snake.length, 7);
      assert.equal(new Set(game.snake.map((cell) => `${cell.x},${cell.y}`)).size, 7);
      assert.ok(game.snake.every((cell) => !game.isWall(cell)));
      assert.ok(game.prey.length >= 1 && game.prey.length <= 2);
      assert.equal(new Set(game.prey.map((prey) => `${prey.x},${prey.y}`)).size, game.prey.length);
      for (const prey of game.prey) {
        assert.equal(game.isWall(prey), false);
        assert.equal(game.snake.some((cell) => cell.x === prey.x && cell.y === prey.y), false);
      }
      game.status = 'levelcomplete';
      if (level === 0) game.nextLevel();
    }
  }
});

test('initial length is configurable, fits smaller boards, and survives a restart', () => {
  const game = new HuntGame({ size: 8, initialLength: 5, random: () => 0 });
  assert.equal(game.snake.length, 5);
  assert.ok(game.snake.every((cell) => !game.isWall(cell)));
  game.start();
  game.tick();
  assert.equal(game.status, 'running');
  assert.equal(game.snake.length, 5);
  game.reset();
  assert.equal(game.status, 'ready');
  assert.equal(game.snake.length, 5);
  assert.ok(game.prey.every((prey) => !game.snake.some((cell) => cell.x === prey.x && cell.y === prey.y)));
  for (const initialLength of [2, 7.5, 23]) {
    assert.throws(() => new HuntGame({ initialLength }), /Initial snake length/);
  }
});

test('successive waves keep exact quotas and only the final capture opens each stage portal', () => {
  const game = new HuntGame({ random: () => .5 });
  assert.equal(game.rules.levels.length, 2);
  for (const expected of [{ mouse: 20 }, { mouse: 5, frog: 15 }]) {
    assert.equal(game.status, 'ready');
    assert.equal(game.activeDurationMs, 0);
    assert.deepEqual(game.caught, Object.fromEntries(Object.keys(expected).map((type) => [type, 0])));
    const captures = Object.fromEntries(Object.keys(expected).map((type) => [type, 0]));
    const quota = Object.values(expected).reduce((sum, count) => sum + count, 0);
    game.start();
    for (let count = 1; count <= quota; count += 1) {
      const before = game.prey.length;
      const type = catchNextPrey(game);
      captures[type] += 1;
      assert.ok(captures[type] <= expected[type]);
      assert.equal(game.snake.length, 7);
      assert.equal(game.status, 'running');
      if (count < quota) {
        assert.equal(game.phase, 'hunting');
        assert.equal(game.portal, null);
        assert.ok(game.prey.length >= 1 && game.prey.length <= 2);
        if (before === 2) assert.equal(game.prey.length, 1);
        for (const prey of game.prey) {
          assert.equal(game.isWall(prey), false);
          assert.equal(game.snake.some((cell) => cell.x === prey.x && cell.y === prey.y), false);
        }
      }
    }
    assert.deepEqual(captures, expected);
    assert.deepEqual(game.caught, expected);
    assert.equal(game.prey.length, 0);
    assert.equal(game.phase, 'portal');
    game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
    game.tick();
    if (game.status === 'levelcomplete') game.nextLevel();
  }
  assert.equal(game.totalCaught, 40);
  assert.equal(game.status, 'won');
  assert.equal(game.completedLevels.length, 2);
});

test('a wave is not refilled until its last prey is caught, and an odd final quota spawns only one', () => {
  const rules = onePreyRules();
  rules.levels[0].preyCounts.mouse = 3;
  const game = new HuntGame({ rules, random: () => .5 });
  game.start();
  assert.equal(game.prey.length, 2);
  const remainingId = game.prey[1].id;
  catchNextPrey(game);
  assert.equal(game.prey.length, 1);
  assert.equal(game.prey[0].id, remainingId);
  catchNextPrey(game);
  assert.equal(game.prey.length, 1);
  assert.notEqual(game.prey[0].id, remainingId);
  assert.equal(game.phase, 'hunting');
  catchNextPrey(game);
  assert.equal(game.phase, 'portal');
  assert.equal(game.caught.mouse, 3);
});

test('newly spawned prey wait a full movement interval even late in a stage', () => {
  const game = new HuntGame({ random: () => 0 });
  game.start();
  game.levelTicks = 120;
  catchNextPrey(game);
  const spawnedAt = game.levelTicks;
  const position = { x: game.prey[0].x, y: game.prey[0].y };
  game.movePrey();
  assert.deepEqual({ x: game.prey[0].x, y: game.prey[0].y }, position);
  game.levelTicks = spawnedAt + 9;
  game.movePrey();
  assert.deepEqual({ x: game.prey[0].x, y: game.prey[0].y }, position);
  game.levelTicks = spawnedAt + 10;
  game.movePrey();
  assert.equal(Math.abs(game.prey[0].x - position.x) + Math.abs(game.prey[0].y - position.y), 1);
});

test('catching the last prey keeps snake length fixed and opens a portal without completing the stage', () => {
  const game = new HuntGame({ rules: onePreyRules() });
  game.start();
  catchLastPrey(game);
  assert.equal(game.snake.length, 7);
  assert.equal(game.totalCaught, 1);
  assert.equal(game.prey.length, 0);
  assert.equal(game.phase, 'portal');
  assert.equal(game.status, 'running');
  assert.equal(game.completedLevels.length, 0);
  assert.equal(game.isWall(game.portal), false);
  assert.equal(game.snake.some((cell) => cell.x === game.portal.x && cell.y === game.portal.y), false);
});

test('the portal is reachable without crossing the current snake body', () => {
  const game = new HuntGame({ rules: onePreyRules() });
  game.start(); catchLastPrey(game);
  const blocked = new Set(game.snake.slice(1).map((cell) => `${cell.x},${cell.y}`));
  const queue = [game.snake[0]];
  const visited = new Set();
  for (let index = 0; index < queue.length; index += 1) {
    const cell = queue[index];
    const key = `${cell.x},${cell.y}`;
    if (visited.has(key) || blocked.has(key) || game.isWall(cell)) continue;
    visited.add(key);
    for (const vector of Object.values(globalThis.ClassicSnake.DIRECTIONS)) queue.push({ x: cell.x + vector.x, y: cell.y + vector.y });
  }
  assert.equal(visited.has(`${game.portal.x},${game.portal.y}`), true);
});

test('time includes the route to the portal and stops exactly at entry', () => {
  const game = new HuntGame({ rules: onePreyRules() });
  game.start(); catchLastPrey(game);
  const afterCapture = game.activeDurationMs;
  game.tick();
  assert.equal(game.activeDurationMs, afterCapture + 125);
  assert.equal(game.status, 'running');
  game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
  game.tick();
  assert.equal(game.status, 'won');
  assert.equal(game.completedLevels[0].activeDurationMs, afterCapture + 250);
  const stopped = game.activeDurationMs;
  game.tick();
  assert.equal(game.activeDurationMs, stopped);
  assert.equal(game.completedLevels.length, 1);
});

test('pause and stage introductions freeze time, while the next stage restores the same snake length', () => {
  const game = new HuntGame();
  game.tick();
  assert.equal(game.activeDurationMs, 0);
  game.start(); game.tick(); game.togglePause();
  const duration = game.activeDurationMs;
  game.tick();
  assert.equal(game.activeDurationMs, duration);
  game.togglePause();
  catchLastPrey(game);
  game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
  game.tick();
  assert.equal(game.status, 'levelcomplete');
  game.nextLevel();
  assert.equal(game.status, 'ready');
  assert.equal(game.activeDurationMs, 0);
  assert.equal(game.snake.length, 7);
  assert.equal(game.completedLevels.length, 1);
});

test('crossing the one-minute mark applies overtime without causing a timeout', () => {
  const rules = onePreyRules();
  rules.preyCatalog[0].moveIntervalMs = 1000000;
  const game = new HuntGame({ rules });
  game.movement.snake = [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }];
  game.prey = [{ id: 'safe', type: 'mouse', x: 10, y: 10 }];
  game.start();
  for (let tick = 0; tick < 488; tick += 1) {
    const head = game.snake[0];
    if (head.x === 19 && game.direction === 'right') game.queueTurn('down');
    if (head.y === 19 && game.direction === 'down') game.queueTurn('left');
    if (head.x === 4 && game.direction === 'left') game.queueTurn('up');
    if (head.y === 4 && game.direction === 'up') game.queueTurn('right');
    game.tick();
  }
  assert.equal(game.activeDurationMs, 61000);
  assert.equal(game.penaltySeconds, 1);
  assert.equal(game.status, 'running');
});

test('prey movement never enters a wall, the snake, or another prey cell', () => {
  const game = new HuntGame({ random: () => .4 });
  game.prey = [
    { id: 'mouse', type: 'mouse', x: 1, y: 1 },
    { id: 'mouse-2', type: 'mouse', x: 2, y: 2 },
    { id: 'frog', type: 'frog', x: 4, y: 4 },
  ];
  const original = structuredClone(game.prey);
  for (let tick = 1; tick <= 100; tick += 1) {
    game.levelTicks = tick;
    game.movePrey();
    assert.equal(new Set(game.prey.map((prey) => `${prey.x},${prey.y}`)).size, 3);
    for (const prey of game.prey) {
      assert.equal(game.isWall(prey), false);
      assert.equal(game.snake.some((cell) => cell.x === prey.x && cell.y === prey.y), false);
    }
  }
  assert.notDeepEqual(game.prey, original);
});

test('mice move one cell every 1250 ms and frogs move two cells every 3000 ms', () => {
  for (const [type, ticks, travel] of [['mouse', 10, 1], ['frog', 24, 2]]) {
    const game = new HuntGame({ random: () => 0 });
    game.prey = [{ id: 'prey', type, x: 8, y: 8, lastMoveAtMs: 0 }];
    game.levelTicks = ticks - 1;
    game.movePrey();
    assert.deepEqual([game.prey[0].x, game.prey[0].y], [8, 8]);
    game.levelTicks = ticks;
    game.movePrey();
    const first = { ...game.prey[0] };
    assert.equal(Math.abs(first.x - 8) + Math.abs(first.y - 8), travel);
    assert.ok(Math.abs(first.x - 12) + Math.abs(first.y - 12) > 8);
    game.levelTicks = ticks * 2 - 1;
    game.movePrey();
    assert.deepEqual(game.prey[0], first);
    game.levelTicks = ticks * 2;
    game.movePrey();
    assert.equal(Math.abs(game.prey[0].x - first.x) + Math.abs(game.prey[0].y - first.y), travel);
  }
});

test('frogs wait instead of making a one-cell hop when every full jump is blocked', () => {
  const game = new HuntGame({ random: () => 0 });
  game.movement.snake = [{ x: 12, y: 12 }, { x: 2, y: 2 }, { x: 1, y: 4 }];
  game.prey = [{ id: 'frog', type: 'frog', x: 1, y: 2 }];
  game.levelTicks = 24;
  game.movePrey();
  assert.deepEqual([game.prey[0].x, game.prey[0].y], [1, 2]);
});

test('frogs cannot jump through body cells or land on them', () => {
  for (const blockers of [[{ x: 2, y: 1 }, { x: 1, y: 2 }], [{ x: 3, y: 1 }, { x: 1, y: 3 }]]) {
    const game = new HuntGame({ random: () => 0 });
    game.movement.snake = [{ x: 12, y: 12 }, ...blockers];
    game.prey = [{ id: 'frog', type: 'frog', x: 1, y: 1 }];
    game.levelTicks = 24;
    game.movePrey();
    assert.deepEqual([game.prey[0].x, game.prey[0].y], [1, 1]);
  }
});

test('distant prey can choose any safe direction instead of always fleeing the snake', () => {
  for (const type of ['mouse', 'frog']) {
    const game = new HuntGame();
    const destinations = new Set();
    for (const draw of [.05, .3, .6, .9]) {
      game.random = () => draw;
      game.prey = [{ id: 'wanderer', type, x: 8, y: 8 }];
      game.levelTicks = 24;
      game.movePrey();
      destinations.add(`${game.prey[0].x},${game.prey[0].y}`);
    }
    assert.equal(destinations.size, 4);
  }
});

test('nearby prey favor escape directions while keeping other safe moves possible', () => {
  const game = new HuntGame();
  let fartherMoves = 0;
  for (let index = 0; index < 100; index += 1) {
    game.random = () => (index + .5) / 100;
    game.prey = [{ id: 'nearby', type: 'mouse', x: 10, y: 10 }];
    game.levelTicks = 10;
    game.movePrey();
    if (Math.abs(game.prey[0].x - 12) + Math.abs(game.prey[0].y - 12) > 4) fartherMoves += 1;
  }
  assert.ok(fartherMoves > 60);
  assert.ok(fartherMoves < 100);
});

test('prey can leave a corner and favor returning inland when the snake is far away', () => {
  const game = new HuntGame({ random: () => .5 });
  game.prey = [{ id: 'corner', type: 'mouse', x: 1, y: 1 }];
  for (const tick of [10, 20]) { game.levelTicks = tick; game.movePrey(); }
  assert.deepEqual([game.prey[0].x, game.prey[0].y], [2, 2]);
  let inwardMoves = 0;
  for (let index = 0; index < 100; index += 1) {
    game.random = () => (index + .5) / 100;
    game.prey = [{ id: 'edge', type: 'mouse', x: 1, y: 8 }];
    game.levelTicks = 10;
    game.movePrey();
    if (game.prey[0].x === 2) inwardMoves += 1;
  }
  assert.ok(inwardMoves > 50);
});

test('a longer seeded simulation keeps mice and frogs safe without collecting them at the edges', () => {
  let seed = 12345;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const game = new HuntGame({ random });
  game.prey = [{ id: 'mouse', type: 'mouse', x: 1, y: 1 }, { id: 'frog', type: 'frog', x: 22, y: 22 }];
  const interiorVisits = { mouse: 0, frog: 0 };
  for (let tick = 1; tick <= 6000; tick += 1) {
    game.levelTicks = tick;
    game.movePrey();
    assert.equal(new Set(game.prey.map((prey) => `${prey.x},${prey.y}`)).size, 2);
    for (const prey of game.prey) {
      assert.equal(game.isWall(prey), false);
      assert.equal(game.snake.some((cell) => cell.x === prey.x && cell.y === prey.y), false);
      if (prey.x > 2 && prey.x < 21 && prey.y > 2 && prey.y < 21) interiorVisits[prey.type] += 1;
    }
  }
  assert.ok(interiorVisits.mouse > 3000);
  assert.ok(interiorVisits.frog > 3000);
});

test('both stages reset to the same 1000-point bonus and one-minute grace period', () => {
  const game = new HuntGame();
  assert.equal(game.rules.timeGraceSeconds, 60);
  assert.deepEqual(game.levelScore(), { foodScore: 2000, timeScore: 1000, score: 3000 });
  game.levelTicks = 488;
  assert.equal(game.levelScore().timeScore, 990);
  game.status = 'levelcomplete'; game.nextLevel();
  assert.equal(game.activeDurationMs, 0);
  assert.deepEqual(game.levelScore(), { foodScore: 2750, timeScore: 1000, score: 3750 });
});

test('time bonus decreases by 10 per complete overtime second and never becomes negative', () => {
  const game = new HuntGame({ stepMs: 1 });
  for (const [duration, expected] of [[60000, 1000], [60999, 1000], [61000, 990], [159999, 10], [160000, 0], [300000, 0]]) {
    game.levelTicks = duration;
    assert.equal(game.levelScore().timeScore, expected);
  }
});

test('running out of time points does not stop the game or disable its portal', () => {
  const game = new HuntGame({ rules: onePreyRules() });
  game.start(); game.levelTicks = 1600;
  catchLastPrey(game);
  assert.equal(game.levelScore().timeScore, 0);
  assert.equal(game.status, 'running');
  assert.equal(game.phase, 'portal');
  game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
  game.tick();
  assert.equal(game.status, 'won');
  assert.equal(game.completedLevels[0].score, 100);
});

test('hitting a wall or body after opening a portal still loses the unfinished stage', () => {
  for (const snake of [
    [{ x: 22, y: 12 }, { x: 21, y: 12 }, { x: 20, y: 12 }],
    [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 5 }],
  ]) {
    const game = new HuntGame({ rules: onePreyRules() });
    game.start(); catchLastPrey(game);
    game.movement.snake = snake;
    game.tick();
    assert.equal(game.status, 'gameover');
    assert.deepEqual(game.completedLevels, []);
  }
});

test('unconfigured coefficients stay null in a completed stage', () => {
  const game = new HuntGame({ rules: onePreyRules() });
  game.catalog.get('mouse').points = null;
  game.level.timeBonusMax = null;
  game.start(); catchLastPrey(game);
  game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
  game.tick();
  assert.deepEqual(game.levelScore(), { foodScore: null, timeScore: null, score: null });
});

test('configured stage results match backend scoring, including portal travel time', () => {
  const hunt = structuredClone(globalThis.HuntRules);
  hunt.timeScoreFloor = 0;
  hunt.preyCatalog.forEach((prey) => { prey.points = 10; });
  hunt.levels.forEach((level) => { level.timeBonusMax = 100; level.timePenaltyPerSecond = 2; });
  const game = new HuntGame({ rules: hunt });
  game.start(); game.levelTicks = 598; catchLastPrey(game);
  game.portal = { x: game.snake[0].x + 1, y: game.snake[0].y };
  game.tick();
  const level = game.completedLevels[0];
  const result = calculateSubmission({
    runId: randomUUID(), mode: 'hunt', rulesVersion: 'fixture-v1', endReason: 'collision',
    activeDurationMs: level.activeDurationMs,
    levelResults: [{ levelId: level.levelId, enteredPortal: true, activeDurationMs: level.activeDurationMs, preyCaught: level.preyCaught }],
  }, { version: 'fixture-v1', classic: { pointsPerFood: null }, hunt });
  assert.equal(result.score, level.score);
  assert.equal(result.scoreBreakdown.timeScore, 70);
  assert.equal(result.scoreBreakdown.foodScore, 200);
});

test('wall collisions still end the Hunt and restart clears the entire campaign', () => {
  const game = new HuntGame();
  game.movement.snake = [{ x: 22, y: 12 }, { x: 21, y: 12 }, { x: 20, y: 12 }];
  game.start(); game.tick();
  assert.equal(game.status, 'gameover');
  assert.equal(game.reason, 'wall');
  game.reset();
  assert.equal(game.status, 'ready');
  assert.equal(game.snake.length, 7);
  assert.equal(game.levelIndex, 0);
  assert.equal(game.totalCaught, 0);
  assert.deepEqual(game.completedLevels, []);
});
