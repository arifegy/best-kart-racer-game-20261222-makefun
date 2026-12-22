// Deterministic showcase scenes for screenshots: ?shot=grid|race|item|finish&seed=1
// Each scene is staged rich from frame one, then runs in slow motion.
import { burst } from './config.js';
import { placeKart } from './karts.js';
import { pointAt } from './track.js';

export function setupShot(G, mode) {
  G.shotMode = mode;
  G.state = 'race';
  const K = G.karts, P = G.player;
  const stage = (list) => list.forEach(([kart, idx, lane, lap], i) => {
    placeKart(G.track, kart, idx, lane, lap);
    kart.item = [null, 'shield', 'boost', null, 'mine', null, 'gull', null][i] || null;
  });

  if (mode === 'grid') {
    // Eight karts on the start grid under the gantry, item boxes ahead.
    K.forEach((kart, i) => {
      const slot = i === 0 ? 7 : i - 1;
      const row = Math.floor(slot / 2), lane = slot % 2 ? 42 : -42;
      placeKart(G.track, kart, 900 - 30 - row * 19, lane, 1);
      kart.vx = 0; kart.vy = 0; kart.speed = 0; kart.totalProg = -30 - row * 19;
    });
    P.item = 'boost';
    G.raceTime = 0; G.banner = 'READY…'; G.bannerT = 99;
    const mid = pointAt(G.track, 878, 0);
    G.camera.x = mid.x; G.camera.y = mid.y;
  } else if (mode === 'race') {
    // Tight pack mid-corner on lap 2; player drifting with blue mini-turbo.
    stage([[P, 330, -18, 2], [K[1], 347, 30, 2], [K[2], 319, 40, 2], [K[3], 309, -46, 2],
           [K[4], 322, -42, 2], [K[5], 299, 14, 2], [K[6], 291, 44, 2], [K[7], 281, -22, 2]]);
    P.drifting = true; P.driftDir = 1; P.driftCharge = 0.95; P.boostT = 1.4; P.boostTier = 1;
    P.item = 'gull'; G.raceTime = 83.4; P.lapStart = 38.2; P.bestLap = 44.6;
    G.banner = ''; G.bannerT = 0;
  } else if (mode === 'item') {
    // Bubble shield up, confetti mine dropped, seagull striking a rival.
    stage([[P, 512, -10, 2], [K[1], 540, 34, 2], [K[2], 498, 44, 2], [K[3], 486, -48, 2],
           [K[4], 478, -30, 2], [K[5], 466, 8, 2], [K[6], 456, 40, 2], [K[7], 446, -26, 2]]);
    P.shieldT = 8; P.boostT = 1.2; P.boostTier = 2; P.item = 'mine';
    K[1].spinT = 1.0;
    const mineP = pointAt(G.track, 496, 26);
    G.mines.push({ x: mineP.x, y: mineP.y, owner: P, armT: 0, ttl: 20, phase: 1 });
    const gullP = pointAt(G.track, 532, 30);
    G.gulls.push({ x: gullP.x, y: gullP.y, vx: 420, vy: 90, owner: P, target: K[1], ttl: 3, phase: 0 });
    burst(G, K[1].x, K[1].y, ['#ff5fa2', '#ffd23d', '#3dc8ff', '#7ed957'], 42, 300, 7, 360);
    G.raceTime = 96.8; P.lapStart = 52.1; P.bestLap = 43.9;
    G.banner = 'SEAGULL STRIKE!'; G.bannerT = 99;
  } else if (mode === 'finish') {
    // Player crosses the line first on lap 3 under confetti.
    stage([[P, 896, -6, 3], [K[1], 862, 36, 3], [K[2], 848, -42, 3], [K[3], 834, 20, 3],
           [K[4], 820, -18, 3], [K[5], 806, 44, 3], [K[6], 792, -36, 3], [K[7], 778, 10, 3]]);
    P.totalProg = 2 * 900 + 896; P.boostT = 1.2; P.boostTier = 2; P.item = null;
    G.raceTime = 138.6; P.lapStart = 95.4; P.bestLap = 42.8;
    G.banner = '🏁 FINISH!'; G.bannerT = 99;
    G.finishShot = true;
    for (let i = 0; i < 3; i++) {
      const p = pointAt(G.track, 898 + i * 8, -50 + i * 50);
      burst(G, p.x, p.y - 30, ['#ff5fa2', '#ffd23d', '#3dc8ff', '#7ed957', '#ffffff'], 46, 330, 7, 330);
    }
  }
  if (mode !== 'grid') { G.camera.x = P.x; G.camera.y = P.y; }
  G.camera.zoom = 1.02;
}
