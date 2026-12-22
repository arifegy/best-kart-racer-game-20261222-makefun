// Kart creation, arcade physics (drift + mini-turbo), AI drivers, rankings.
import { RACERS, TOTAL_LAPS, TRACK_WIDTH, clamp, angleDiff, spawnParticle, burst, ordinal } from './config.js';
import { pointAt, nearestSample, surfaceAt, N } from './track.js';

export function createKarts(track, difficulty) {
  return RACERS.map((r, i) => {
    const slot = i === 0 ? 7 : i - 1;               // player starts 8th, fights forward
    const row = Math.floor(slot / 2), lane = slot % 2 ? 40 : -40;
    const p = pointAt(track, N - 26 - row * 17, lane);   // grid just behind the line
    return {
      ...r, isPlayer: i === 0, x: p.x, y: p.y, vx: 0, vy: 0, angle: p.angle,
      speed: 0, sampleIdx: (N - 26 - row * 17) % N, lap: 1, prog: -26 - row * 17,
      totalProg: -26 - row * 17, lane, homeLane: lane, skill: i === 0 ? 1 : 0.82 + ((i * 37) % 10) / 55,
      item: null, boostT: 0, shieldT: 0, spinT: 0, driftDir: 0, driftCharge: 0, drifting: false,
      finished: false, finishTime: null, lapStart: 0, lastLap: null, bestLap: null,
      position: i + 1, surface: 'asphalt', aiItemT: 2 + i, wobble: i * 1.93, steerVis: 0,
      difficulty,
    };
  });
}

export function placeKart(track, kart, idx, lane, lap = 1) {
  const p = pointAt(track, idx, lane);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle; kart.lane = lane;
  kart.sampleIdx = ((Math.round(idx) % N) + N) % N;
  kart.prog = idx; kart.lap = lap;
  kart.totalProg = (lap - 1) * N + idx;
  kart.vx = Math.cos(p.angle) * 330; kart.vy = Math.sin(p.angle) * 330; kart.speed = 330;
}

const MAX_SPEED = 392;

export function updateKart(G, kart, input, dt) {
  const track = G.track;
  const surf = surfaceAt(track, kart.x, kart.y, kart.sampleIdx);
  kart.surface = surf.kind;
  // Unwrapped race progress from the nearest spline sample.
  let delta = surf.idx - kart.sampleIdx;
  if (delta > N / 2) delta -= N; if (delta < -N / 2) delta += N;
  if (Math.abs(delta) < 130) kart.totalProg += delta;
  kart.sampleIdx = surf.idx;

  const fwdX = Math.cos(kart.angle), fwdY = Math.sin(kart.angle);
  let fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
  const latX = kart.vx - fwdX * fwdSpeed, latY = kart.vy - fwdY * fwdSpeed;

  if (kart.spinT > 0) {
    kart.spinT -= dt; kart.angle += dt * 11; input = { throttle: 0, brake: 0, steer: 0, drift: false };
    if (Math.random() < 0.5) spawnParticle(G, { x: kart.x, y: kart.y - 16, vx: (Math.random() - 0.5) * 60, vy: -70, ttl: 0.5, size: 5, color: '#ffe45e', shape: 'star', gravity: 0 });
  }
  // Steering: sharper while drifting; drift charges a two-stage mini-turbo.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && fwdSpeed > 190 && kart.spinT <= 0;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || fwdSpeed < 130) {
      if (kart.driftCharge > 1.15) { kart.boostT = Math.max(kart.boostT, 0.85); kart.boostTier = 2; }
      else if (kart.driftCharge > 0.45) { kart.boostT = Math.max(kart.boostT, 0.5); kart.boostTier = 1; }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
      kart.angle += kart.driftDir * dt * 2.05 * clamp(fwdSpeed / MAX_SPEED, 0.4, 1);
      if (Math.random() < 0.85) spawnParticle(G, { x: kart.x - fwdX * 18, y: kart.y - fwdY * 18,
        vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 50, vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 50,
        ttl: 0.55, size: 7 + Math.random() * 8, color: 'rgba(235,240,245,0.55)', shape: 'puff', gravity: -30 });
      G.skids.push({ x: kart.x - fwdX * 14 - fwdY * 11, y: kart.y - fwdY * 14 + fwdX * 11, a: kart.angle, ttl: 6 });
      G.skids.push({ x: kart.x - fwdX * 14 + fwdY * 11, y: kart.y - fwdY * 14 - fwdX * 11, a: kart.angle, ttl: 6 });
      if (G.skids.length > 1400) G.skids.splice(0, G.skids.length - 1400);
    }
  } else {
    kart.angle += input.steer * dt * 2.55 * clamp(fwdSpeed / 240, -0.55, 1) * (fwdSpeed < 0 ? -1 : 1);
  }
  kart.steerVis = input.steer;

  // Surface & boost speed caps: gravel shortcut and offroad both drag.
  let cap = MAX_SPEED * (kart.isPlayer ? 1 : kart.difficulty.aiSpeed * kart.skill * (kart.rubber || 1));
  if (surf.kind === 'gravel') cap *= 0.68;
  if (surf.kind === 'offroad') cap *= 0.52;
  if (kart.boostT > 0) { kart.boostT -= dt; cap = Math.max(cap, 545); }
  if (kart.shieldT > 0) kart.shieldT -= dt;

  const accel = kart.boostT > 0 ? 460 : 305;
  if (input.throttle) { kart.vx += fwdX * accel * dt; kart.vy += fwdY * accel * dt; }
  if (input.brake) {
    if (fwdSpeed > 24) { kart.vx -= fwdX * 430 * dt; kart.vy -= fwdY * 430 * dt; }
    else { kart.vx -= fwdX * 165 * dt; kart.vy -= fwdY * 165 * dt; }
  }
  if (kart.boostT > 0) { // flame trail, blue then orange by tier
    const cols = kart.boostTier >= 2 ? ['#ff9a3d', '#ffd23d', '#ff5e3a'] : ['#3dc8ff', '#7fe7ff', '#2b7fff'];
    for (let i = 0; i < 2; i++) spawnParticle(G, { x: kart.x - fwdX * 24, y: kart.y - fwdY * 24,
      vx: -fwdX * 190 + (Math.random() - 0.5) * 70, vy: -fwdY * 190 + (Math.random() - 0.5) * 70,
      ttl: 0.32, size: 8 + Math.random() * 7, color: cols[i % 3], shape: 'flame', gravity: 0 });
  }
  if (surf.kind === 'offroad' && Math.abs(fwdSpeed) > 90 && Math.random() < 0.6)
    spawnParticle(G, { x: kart.x, y: kart.y, vx: -kart.vx * 0.25, vy: -kart.vy * 0.25 - 40, ttl: 0.5, size: 5, color: '#bfe9ff', shape: 'drop', gravity: 420 });

  // Grip: kill lateral velocity (less while drifting), then drag toward cap.
  const grip = kart.drifting ? 2.1 : 8.5;
  kart.vx -= latX * Math.min(1, grip * dt); kart.vy -= latY * Math.min(1, grip * dt);
  fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
  const dragK = fwdSpeed > cap ? 2.6 : 0.32;
  const drag = Math.exp(-dragK * dt * (input.throttle ? 0.55 : 1.6));
  kart.vx *= drag; kart.vy *= drag;
  if (!input.throttle && Math.abs(fwdSpeed) < 6) { kart.vx = 0; kart.vy = 0; }

  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = kart.vx * fwdX + kart.vy * fwdY;

  // Harbor barrier: soft wall beyond the sand, unless on the shortcut.
  const after = nearestSample(track, kart.x, kart.y, kart.sampleIdx, 46);
  const wall = TRACK_WIDTH / 2 + 118;
  if (after.dist > wall && surf.kind !== 'gravel') {
    const p = track.pts[after.idx];
    const dx = kart.x - p.x, dy = kart.y - p.y, m = Math.hypot(dx, dy) || 1;
    kart.x = p.x + dx / m * wall; kart.y = p.y + dy / m * wall;
    const vn = (kart.vx * dx + kart.vy * dy) / m;
    if (vn > 0) { kart.vx -= dx / m * vn * 1.45; kart.vy -= dy / m * vn * 1.45; }
    if (kart.isPlayer && vn > 60) G.sound?.thud();
  }
  // Lap crossing (progress-based, so the shortcut counts fairly).
  const newLap = Math.floor(kart.totalProg / N) + 1;
  if (newLap > kart.lap && G.state === 'race') {
    kart.lastLap = G.raceTime - kart.lapStart; kart.lapStart = G.raceTime;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    kart.lap = newLap;
    if (kart.lap > TOTAL_LAPS && !kart.finished) {
      kart.finished = true; kart.finishTime = G.raceTime;
      if (kart.isPlayer) G.onPlayerFinish?.();
    } else if (kart.isPlayer) {
      G.banner = kart.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${kart.lap}/${TOTAL_LAPS}`;
      G.bannerT = 2.2; G.sound?.lap();
    }
  }
}

// --- AI: follow a racing line, brake for bends, dodge rivals, use items. ---
export function aiInput(G, kart, dt) {
  const track = G.track, diff = kart.difficulty;
  // Gentle rubber-banding keeps the pack honest but close.
  const gap = (G.player.totalProg - kart.totalProg) / N;
  kart.rubber = 1 + clamp(gap, -0.35, 0.35) * diff.rubber * 2.4;

  let lane = kart.homeLane * 0.55 + Math.sin(G.time * 0.35 + kart.wobble) * 26;
  const here = track.pts[kart.sampleIdx];
  lane += clamp(-here.curve * 130, -46, 46);            // apex the bend
  for (const other of G.karts) {                        // avoid karts just ahead
    if (other === kart) continue;
    const dx = other.x - kart.x, dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 0 && ahead < 95 && Math.abs(side) < 34) lane += side > 0 ? -52 : 52;
  }
  lane = clamp(lane, -58, 58);
  const look = 34 + Math.abs(kart.speed) * 0.16;
  const target = pointAt(track, kart.sampleIdx + look, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const err = angleDiff(want, kart.angle);
  const bend = Math.abs(track.pts[(kart.sampleIdx + 42) % N].curve);
  const cornerSpeed = 392 * clamp(1.12 - bend * 1.5, 0.52, 1) * diff.aiSpeed * kart.skill;
  const throttle = kart.speed < cornerSpeed ? 1 : 0;
  const brake = kart.speed > cornerSpeed + 55 ? 1 : 0;
  const drift = Math.abs(err) > 0.42 && kart.speed > 265 && diff.aiSkill > 0.6;
  // Item use on a loose timer when it makes sense.
  kart.aiItemT -= dt;
  if (kart.item && kart.aiItemT <= 0 && kart.spinT <= 0) { G.useItem(kart); kart.aiItemT = 2.5 + Math.random() * 4; }
  return { throttle, brake, steer: clamp(err * 2.4, -1, 1), drift };
}

export function updateRankings(G) {
  const sorted = [...G.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.totalProg - a.totalProg));
  sorted.forEach((k, i) => k.position = i + 1);
  G.standings = sorted;
  return sorted;
}

// Kart-vs-kart bumps: positional separation + a little velocity exchange.
export function collideKarts(G) {
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 40) {
      const push = (40 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) { a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42; b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
        if (a.isPlayer || b.isPlayer) G.sound?.thud(); }
    }
  }
}

export function hitKart(G, kart, source) {
  if (kart.spinT > 0 || kart.finished) return false;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    burst(G, kart.x, kart.y, ['#7fe7ff', '#ffffff'], 18, 190, 5, 60);
    if (kart.isPlayer) { G.banner = 'SHIELD BLOCKED IT!'; G.bannerT = 1.6; }
    G.sound?.shieldPop();
    return true;
  }
  kart.spinT = 1.15; kart.boostT = 0; kart.drifting = false;
  kart.vx *= 0.35; kart.vy *= 0.35;
  burst(G, kart.x, kart.y, ['#ff5fa2', '#ffd23d', '#3dc8ff', '#7ed957'], 30, 260, 6, 380);
  if (kart.isPlayer) { G.banner = source === 'mine' ? 'CONFETTI MINE!' : 'SEAGULL STRIKE!'; G.bannerT = 1.6; G.shake = 9; }
  G.sound?.spinHit();
  return true;
}
export { ordinal };
