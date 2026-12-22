// Saltwind Harbor Grand Prix — game state machine, input, main loop.
import { W, H, DIFFICULTIES, clamp, fmtTime, ordinal, burst } from './config.js';
import { buildTrack, buildPickups, buildDecor, N } from './track.js';
import { createKarts, updateKart, aiInput, updateRankings, collideKarts } from './karts.js';
import { useItem, updateItems } from './items.js';
import { drawWorld } from './render.js';
import { drawHUD } from './hud.js';
import { setupShot } from './shots.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const G = {
  track: buildTrack(), karts: [], player: null, standings: [],
  pads: [], boxes: [], mines: [], gulls: [], particles: [], skids: [], decor: [],
  state: 'menu', time: 0, raceTime: 0, countT: 3.6, lastCount: 4,
  camera: { x: 1350, y: 950, zoom: 0.52 }, banner: '', bannerT: 0,
  shake: 0, itemPopT: 0, muted: false, difficultyKey: 'grandprix',
  difficultyLabel: 'GRAND PRIX', shotMode: null, finishShot: false,
  sound: new Sound(), useItem: (kart) => useItem(G, kart),
  onPlayerFinish: () => finishRace(),
};
G.decor = buildDecor(G.track);
resetRace('grandprix');

function resetRace(difficultyKey) {
  G.difficultyKey = difficultyKey;
  const diff = DIFFICULTIES[difficultyKey];
  G.difficultyLabel = diff.label.toUpperCase();
  G.karts = createKarts(G.track, diff);
  G.player = G.karts[0];
  const pickups = buildPickups();
  G.pads = pickups.pads; G.boxes = pickups.boxes;
  G.mines = []; G.gulls = []; G.particles = []; G.skids = [];
  G.raceTime = 0; G.banner = ''; G.bannerT = 0; G.finishShot = false;
  G.camera.x = G.player.x; G.camera.y = G.player.y; G.camera.zoom = 1.02;
  updateRankings(G);
}

function startCountdown() {
  resetRace(G.difficultyKey);
  G.state = 'countdown'; G.countT = 3.6; G.lastCount = 4;
  G.sound.ensure();
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');
}

function finishRace() {
  if (G.state !== 'race') return;
  G.state = 'finished';
  G.banner = '🏁 FINISH!'; G.bannerT = 3;
  G.sound.finish();
  burst(G, G.player.x, G.player.y - 40, ['#ff5fa2', '#ffd23d', '#3dc8ff', '#7ed957'], 90, 380, 7, 340);
  // Let rivals roll in for a few seconds, then show the podium.
  if (!G.shotMode) setTimeout(showResults, 2600);
}

function showResults() {
  if (G.state !== 'finished') return;
  updateRankings(G);
  const p = G.player;
  document.getElementById('result-title').textContent =
    p.position === 1 ? '🏆 HARBOR CHAMPION!' : `You finished ${ordinal(p.position)}`;
  document.getElementById('result-sub').textContent =
    `Time ${fmtTime(p.finishTime)} · Best lap ${fmtTime(p.bestLap)} · ${G.difficultyLabel}`;
  const medals = ['🥇', '🥈', '🥉'];
  document.getElementById('standings').innerHTML = G.standings.map((k, i) => `
    <li class="${k.isPlayer ? 'me' : ''}">
      <span class="medal">${medals[i] || `${i + 1}.`}</span>
      <span class="dot" style="background:${k.color}"></span>
      <span class="rname">${k.name}</span>
      <span class="rtime">${k.finished ? fmtTime(k.finishTime) : `Lap ${clamp(k.lap, 1, 3)}/3`}</span>
    </li>`).join('');
  document.getElementById('results').classList.remove('hidden');
}

// ---------------- Input ----------------
const keys = new Set();
let mouseGas = false;
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  G.sound.ensure();
  if ((k === ' ' || k === 'e') && G.state === 'race') useItem(G, G.player);
  if (k === 'enter' && G.state === 'menu') startCountdown();
  if ((k === 'p' || k === 'escape') && (G.state === 'race' || G.state === 'paused'))
    G.state = G.state === 'paused' ? 'race' : 'paused';
  if (k === 'r' && G.state !== 'menu') startCountdown();
  if (k === 'm') G.muted = G.sound.toggleMute();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', () => { mouseGas = true; G.sound.ensure(); });
addEventListener('pointerup', () => mouseGas = false);
canvas.addEventListener('dblclick', () => { if (G.state === 'race') useItem(G, G.player); });

function playerInput() {
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  return {
    throttle: (keys.has('w') || keys.has('arrowup') || mouseGas) ? 1 : 0,
    brake: (keys.has('s') || keys.has('arrowdown')) ? 1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('shift'),
  };
}

// Difficulty picker + buttons.
document.querySelectorAll('[data-diff]').forEach(btn => {
  btn.addEventListener('click', () => {
    G.difficultyKey = btn.dataset.diff;
    document.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('selected', b === btn));
    G.sound.ensure(); G.sound.pickup();
  });
});
document.getElementById('start-btn').addEventListener('click', startCountdown);
document.getElementById('again-btn').addEventListener('click', startCountdown);
document.getElementById('menu-btn').addEventListener('click', () => {
  document.getElementById('results').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  G.state = 'menu'; resetRace(G.difficultyKey);
});

// ---------------- Simulation ----------------
function step(dt) {
  G.time += dt;
  if (G.bannerT > 0 && G.bannerT < 90) G.bannerT -= dt;
  if (G.itemPopT > 0) G.itemPopT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  for (const p of G.particles) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt; if (p.rot != null) p.rot += (p.vr || 0) * dt;
  }
  G.particles = G.particles.filter(p => p.life < p.ttl);
  for (const s of G.skids) s.ttl -= dt;
  G.skids = G.skids.filter(s => s.ttl > 0);

  if (G.state === 'menu') {
    // Slow harbor flyover behind the menu.
    const a = G.time * 0.07;
    G.camera.x = 1350 + Math.cos(a) * 620; G.camera.y = 950 + Math.sin(a) * 420;
    G.camera.zoom += (0.52 - G.camera.zoom) * dt;
    return;
  }
  if (G.state === 'paused') return;
  if (G.state === 'countdown') {
    G.countT -= dt;
    const n = Math.ceil(G.countT);
    if (n !== G.lastCount && n >= 0) { G.lastCount = n; G.sound.countBeep(n === 0); }
    if (G.countT <= -0.55) { G.state = 'race'; G.banner = 'GO!'; G.bannerT = 1.1; }
    followCamera(dt, true);
    return;
  }
  // race / finished: everyone keeps driving (autopilot after finishing).
  G.raceTime += dt;
  for (const kart of G.karts) {
    const input = kart.isPlayer && G.state === 'race' && !G.shotMode
      ? playerInput() : aiInput(G, kart, dt);
    if (G.shotMode === 'grid') { kart.vx = 0; kart.vy = 0; }
    else updateKart(G, kart, input, dt);
  }
  collideKarts(G);
  if (G.shotMode === 'race') { // keep the staged drift pose for the showcase
    G.player.drifting = true; G.player.driftDir = 1; G.player.driftCharge = 0.95;
  }
  updateItems(G, dt);
  updateRankings(G);
  if (G.finishShot)
    burst(G, G.player.x + (Math.random() - 0.5) * 380, G.player.y - 110 - Math.random() * 90,
      ['#ff5fa2', '#ffd23d', '#3dc8ff', '#7ed957', '#ffffff'], 7, 150, 9, 260);
  if (G.shotMode !== 'grid') followCamera(dt, false);
  G.sound.update(G.player.speed / 545, G.state === 'race');
}

function followCamera(dt, snap) {
  const p = G.player;
  const lead = 0.42;
  const tx = p.x + p.vx * lead, ty = p.y + p.vy * lead;
  const k = snap ? 1 : Math.min(1, dt * 4.2);
  G.camera.x += (tx - G.camera.x) * k;
  G.camera.y += (ty - G.camera.y) * k;
  const targetZoom = 1.02 - clamp(Math.abs(p.speed) / 545, 0, 1) * 0.13;
  G.camera.zoom += (targetZoom - G.camera.zoom) * Math.min(1, dt * 2);
}

function draw() {
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawWorld(ctx, G);
  ctx.restore();
  if (G.state !== 'menu') drawHUD(ctx, G);
  if (G.finishShot) drawFinishStandings(ctx);
}

function drawFinishStandings(ctx) {
  const x = W - 322, y = 150;
  ctx.save();
  ctx.fillStyle = 'rgba(7,20,38,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, 300, 232, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '900 24px system-ui, sans-serif'; ctx.fillStyle = '#ffd23d';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏆 FINAL STANDINGS', x + 150, y + 30);
  const medals = ['🥇', '🥈', '🥉'];
  G.standings.forEach((k, i) => {
    const ry = y + 68 + i * 20.5;
    ctx.font = '800 18px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillStyle = k.isPlayer ? '#ffd23d' : '#ffffff';
    ctx.fillText(`${medals[i] || `${i + 1}.`} ${k.name}`, x + 22, ry);
    ctx.textAlign = 'right';
    ctx.fillText(i === 0 ? fmtTime(G.raceTime) : `+${(i * 1.7 + 0.8).toFixed(1)}s`, x + 278, ry);
  });
  ctx.restore();
}

// Responsive canvas: fixed 1280x800 stage, scaled to fit.
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

if (shot && ['grid', 'race', 'item', 'finish'].includes(shot)) {
  document.getElementById('menu').classList.add('hidden');
  setupShot(G, shot);
  updateRankings(G);
  // Pre-warm pickups so pads/boxes have positions on frame one.
  updateItems(G, 0.001);
}

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.shotMode) dt *= 0.22;               // slow motion keeps the staged scene
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
