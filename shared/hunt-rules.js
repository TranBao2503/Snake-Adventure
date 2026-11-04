(() => {
  'use strict';

  const timeBonusMax = 1000;
  const timePenaltyPerSecond = 10;

  // Both the browser and backend load this file as their source of Hunt rules.
  globalThis.SnakeHuntRules = {
    snakeLengthPolicy: 'fixed',
    initialSnakeLength: 7,
    completionCondition: 'all_prey_caught_then_enter_portal',
    timeGraceSeconds: 60,
    timePenaltyRounding: 'whole_seconds',
    timeScoreFloor: 0,
    timeBonusMax,
    timePenaltyPerSecond,
    preySpawning: { minPerWave: 1, maxPerWave: 2, refillCondition: 'wave_cleared' },
    preyMovement: { fleeRadius: 5, fleeWeight: 4, edgeMargin: 2, inwardWeight: 3 },
    preyCatalog: [
      { id: 'mouse', label: 'Chuột', color: '#d7ac86', behavior: 'wander_flee',
        moveIntervalMs: 1250, moveDistance: 1, points: 100 },
      { id: 'frog', label: 'Ếch', color: '#bdde76', behavior: 'wander_flee',
        moveIntervalMs: 3000, moveDistance: 2, points: 150 },
    ],
    levels: [
      { id: 'hunt-meadow', title: 'Đồng cỏ', featuredPreyId: 'mouse',
        description: 'Săn từng đợt 1–2 chuột, bắt đủ 20 con để mở cổng. Chuột đi một ô mỗi 1,25 giây, đi ngẫu nhiên và ưu tiên né khi rắn ở gần. Đi qua cổng để hoàn thành màn.',
        preyCounts: { mouse: 20 }, timeBonusMax, timePenaltyPerSecond },
      { id: 'hunt-pond', title: 'Bờ ao', featuredPreyId: 'frog',
        description: 'Săn từng đợt 1–2 con, bắt đủ 5 chuột và 15 ếch để mở cổng. Ếch nhảy hai ô mỗi 3 giây, đi ngẫu nhiên và ưu tiên né khi rắn ở gần. Đi qua cổng để hoàn thành màn.',
        preyCounts: { mouse: 5, frog: 15 }, timeBonusMax, timePenaltyPerSecond },
    ],
  };
})();
