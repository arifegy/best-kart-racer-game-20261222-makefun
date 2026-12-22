// Track geometry: a closed Catmull-Rom spline around Saltwind Harbor,
// plus the gravel shortcut, boost pads, item boxes and harbor scenery.
import { TRACK_WIDTH, WORLD, clamp, mulberry32 } from './config.js';

const CONTROL = [
  [430, 980], [620, 560], [1050, 330], [1560, 300], [2050, 430], [2330, 760],
  [2240, 1170], [1820, 1420], [1300, 1330], [900, 1560], [470, 1420], [330, 1180],
];
export const N = 900; // spline samples

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

// Gravel shortcut: a chord cutting the north-east hairpin. Shorter, but slow.
export const SHORTCUT = [[1760, 352], [2020, 520], [2226, 812]];
export const SHORTCUT_WIDTH = 76;

export function buildTrack() {
  const pts = [];
  const per = N / CONTROL.length;
  for (let s = 0; s < CONTROL.length; s++) {
    const p0 = CONTROL[(s - 1 + CONTROL.length) % CONTROL.length], p1 = CONTROL[s];
    const p2 = CONTROL[(s + 1) % CONTROL.length], p3 = CONTROL[(s + 2) % CONTROL.length];
    for (let i = 0; i < per; i++) { const [x, y] = catmull(p0, p1, p2, p3, i / per); pts.push({ x, y }); }
  }
  let length = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], c = pts[(i - 1 + N) % N];
    a.tx = b.x - c.x; a.ty = b.y - c.y;
    const m = Math.hypot(a.tx, a.ty) || 1; a.tx /= m; a.ty /= m;
    a.nx = -a.ty; a.ny = a.tx;                       // left normal
    a.angle = Math.atan2(a.ty, a.tx);
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 26) % N];
    let d = b.angle - a.angle; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    a.curve = d;                                     // signed bend ahead
  }
  return { pts, length };
}

export function pointAt(track, idx, lane = 0) {
  const i = ((Math.floor(idx) % N) + N) % N, f = idx - Math.floor(idx);
  const a = track.pts[i], b = track.pts[(i + 1) % N];
  return {
    x: a.x + (b.x - a.x) * f + a.nx * lane,
    y: a.y + (b.y - a.y) * f + a.ny * lane,
    angle: a.angle, nx: a.nx, ny: a.ny, curve: a.curve,
  };
}

// Nearest spline sample near a hint index (karts move continuously).
export function nearestSample(track, x, y, hint = 0, span = 90) {
  let best = hint, bd = Infinity;
  for (let o = -span; o <= span; o++) {
    const i = ((hint + o) % N + N) % N, p = track.pts[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (bd > 420 * 420) { // teleported / shot setup: full search
    for (let i = 0; i < N; i++) { const p = track.pts[i]; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i; } }
  }
  return { idx: best, dist: Math.sqrt(bd) };
}

function distToSegment(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L, 0, 1);
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}
export function shortcutDist(x, y) {
  return Math.min(distToSegment(x, y, SHORTCUT[0], SHORTCUT[1]), distToSegment(x, y, SHORTCUT[1], SHORTCUT[2]));
}

// 'asphalt' | 'gravel' (shortcut) | 'offroad' (sand / shallow water edge)
export function surfaceAt(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint, 46);
  if (near.dist <= TRACK_WIDTH / 2) return { kind: 'asphalt', ...near };
  if (shortcutDist(x, y) <= SHORTCUT_WIDTH / 2) return { kind: 'gravel', ...near };
  return { kind: 'offroad', ...near };
}

// Boost pads & item boxes, placed by spline index + lane offset.
export function buildPickups() {
  const pads = [120, 300, 470, 640, 790].map((idx, i) => ({ idx, lane: [-34, 30, -28, 34, 0][i] }));
  const boxes = [];
  for (const idx of [26, 110, 210, 360, 520, 690, 840])
    for (const lane of [-42, 0, 42]) boxes.push({ idx: idx + (lane === 0 ? 6 : 0), lane, taken: 0, spin: Math.random() * 6 });
  return { pads, boxes };
}

// Deterministic harbor scenery, kept clear of the racing surface.
export function buildDecor(track) {
  const rnd = mulberry32(20261222);
  const decor = [];
  // Land is a band around the circuit; scenery sits on it, never floating.
  const clear = (x, y, pad) => { const d = nearestSample(track, x, y, 0, N).dist;
    return d > TRACK_WIDTH / 2 + pad && d < TRACK_WIDTH / 2 + 168 && shortcutDist(x, y) > SHORTCUT_WIDTH / 2 + pad - 20; };
  const containerCols = ['#e4572e', '#2a9d8f', '#e9c46a', '#457b9d', '#c7519c', '#6a994e'];
  let guard = 0;
  while (decor.filter(d => d.kind === 'container').length < 26 && guard++ < 900) {
    const x = 180 + rnd() * (WORLD.w - 360), y = 150 + rnd() * (WORLD.h - 300);
    if (clear(x, y, 66)) decor.push({ kind: 'container', x, y, rot: Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.24, color: containerCols[Math.floor(rnd() * 6)], stack: rnd() < 0.4 });
  }
  guard = 0;
  while (decor.filter(d => d.kind === 'tree').length < 70 && guard++ < 1600) {
    const x = 120 + rnd() * (WORLD.w - 240), y = 110 + rnd() * (WORLD.h - 220);
    if (clear(x, y, 30)) decor.push({ kind: 'tree', x, y, r: 17 + rnd() * 16, hue: rnd() });
  }
  guard = 0;
  while (decor.filter(d => d.kind === 'stall').length < 12 && guard++ < 700) {
    const x = 220 + rnd() * (WORLD.w - 440), y = 190 + rnd() * (WORLD.h - 380);
    if (clear(x, y, 52)) decor.push({ kind: 'stall', x, y, rot: rnd() * Math.PI, color: containerCols[Math.floor(rnd() * 6)] });
  }
  // Lamps hug the circuit edge; boats & buoys sit out on the water.
  for (let i = 0; i < N; i += 45) {
    const p = pointAt(track, i, (i / 45) % 2 ? TRACK_WIDTH / 2 + 34 : -TRACK_WIDTH / 2 - 34);
    if (shortcutDist(p.x, p.y) > 90) decor.push({ kind: 'lamp', x: p.x, y: p.y });
  }
  const boats = [[240, 260], [1250, 130], [2480, 330], [2520, 1420], [1500, 1740], [260, 1660], [1350, 880], [700, 1080]];
  boats.forEach(([x, y], i) => decor.push({ kind: 'boat', x, y, rot: i * 0.9 + 0.4, color: containerCols[i % 6], phase: i * 1.7 }));
  guard = 0;
  while (decor.filter(d => d.kind === 'buoy').length < 20 && guard++ < 800) {
    const x = 90 + rnd() * (WORLD.w - 180), y = 80 + rnd() * (WORLD.h - 160);
    if (nearestSample(track, x, y, 0, N).dist > TRACK_WIDTH / 2 + 200) decor.push({ kind: 'buoy', x, y, phase: rnd() * 6 });
  }
  decor.push({ kind: 'lighthouse', x: 2520, y: 980 });
  decor.push({ kind: 'lighthouse', x: 170, y: 760 });
  return decor;
}
