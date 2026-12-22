// Original items: Tide Boost, Bubble Shield, Confetti Mine, Seagull Swoop.
// Plus boost pads and floating item boxes.
import { clamp, spawnParticle, burst } from './config.js';
import { pointAt } from './track.js';
import { hitKart } from './karts.js';

export function rollItem(kart) {
  const r = Math.random();
  if (kart.position <= 2) return r < 0.34 ? 'mine' : r < 0.62 ? 'shield' : r < 0.86 ? 'boost' : 'gull';
  if (kart.position >= 6) return r < 0.42 ? 'boost' : r < 0.72 ? 'gull' : r < 0.9 ? 'shield' : 'mine';
  return ['boost', 'shield', 'mine', 'gull'][Math.floor(r * 4)];
}

export function useItem(G, kart) {
  if (!kart.item || kart.spinT > 0) return;
  const item = kart.item; kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (item === 'boost') {
    kart.boostT = Math.max(kart.boostT, 1.5); kart.boostTier = 2;
    burst(G, kart.x - fx * 22, kart.y - fy * 22, ['#19c8e8', '#bfe9ff', '#ffffff'], 20, 200, 6, 40);
    if (kart.isPlayer) G.sound?.boost();
  } else if (item === 'shield') {
    kart.shieldT = 9;
    if (kart.isPlayer) G.sound?.shieldUp();
  } else if (item === 'mine') {
    G.mines.push({ x: kart.x - fx * 46, y: kart.y - fy * 46, owner: kart, armT: 0.7, ttl: 26, phase: Math.random() * 6 });
    if (kart.isPlayer) G.sound?.drop();
  } else if (item === 'gull') {
    // Target the nearest rival ahead in race progress.
    let target = null, best = Infinity;
    for (const o of G.karts) {
      if (o === kart || o.finished) continue;
      const gap = o.totalProg - kart.totalProg;
      if (gap > -12 && gap < best) { best = gap; target = o; }
    }
    G.gulls.push({ x: kart.x + fx * 34, y: kart.y + fy * 34, vx: fx * 430, vy: fy * 430,
      owner: kart, target, ttl: 4.2, phase: Math.random() * 6 });
    if (kart.isPlayer) G.sound?.gull();
  }
}

export function updateItems(G, dt) {
  // Item boxes: pickup radius, respawn after 6 s.
  for (const box of G.boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    const p = pointAt(G.track, box.idx, box.lane); box.x = p.x; box.y = p.y;
    for (const kart of G.karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 42) {
        kart.item = rollItem(kart); box.taken = 6;
        burst(G, p.x, p.y, ['#ffd23d', '#ff8fc7', '#7fe7ff'], 16, 180, 5, 120);
        if (kart.isPlayer) { G.sound?.pickup(); G.itemPopT = 0.45; }
        break;
      }
    }
  }
  // Boost pads.
  for (const pad of G.pads) {
    const p = pointAt(G.track, pad.idx, pad.lane); pad.x = p.x; pad.y = p.y; pad.angle = p.angle;
    for (const kart of G.karts) {
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 52 && kart.spinT <= 0) {
        if (kart.boostT < 0.55) { kart.boostT = 0.95; kart.boostTier = 1; if (kart.isPlayer) G.sound?.boost(); }
      }
    }
  }
  // Confetti mines.
  for (const mine of G.mines) {
    mine.ttl -= dt; mine.armT -= dt;
    if (mine.armT > 0) continue;
    for (const kart of G.karts) {
      if (kart === mine.owner && mine.ttl > 24.5) continue;
      if (Math.hypot(kart.x - mine.x, kart.y - mine.y) < 36) {
        hitKart(G, kart, 'mine'); mine.ttl = 0; break;
      }
    }
  }
  G.mines = G.mines.filter(m => m.ttl > 0);
  // Seagulls: steer toward their target, flap particles behind.
  for (const gull of G.gulls) {
    gull.ttl -= dt;
    if (gull.target && !gull.target.finished) {
      const want = Math.atan2(gull.target.y - gull.y, gull.target.x - gull.x);
      const cur = Math.atan2(gull.vy, gull.vx);
      let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      const na = cur + clamp(d, -2.6 * dt, 2.6 * dt), sp = 520;
      gull.vx = Math.cos(na) * sp; gull.vy = Math.sin(na) * sp;
    }
    gull.x += gull.vx * dt; gull.y += gull.vy * dt;
    if (Math.random() < 0.7) spawnParticle(G, { x: gull.x, y: gull.y, vx: -gull.vx * 0.1, vy: 26, ttl: 0.4, size: 4, color: 'rgba(255,255,255,0.8)', shape: 'drop', gravity: 60 });
    for (const kart of G.karts) {
      if (kart === gull.owner) continue;
      if (Math.hypot(kart.x - gull.x, kart.y - gull.y) < 38) { hitKart(G, kart, 'gull'); gull.ttl = 0; break; }
    }
  }
  G.gulls = G.gulls.filter(g => g.ttl > 0);
}
