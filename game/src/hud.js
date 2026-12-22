// Big, readable HUD: lap, position, timers, leaderboard, minimap,
// speedometer, held item, banners and the countdown.
import { W, H, TOTAL_LAPS, ITEMS, clamp, fmtTime, ordinal, TAU } from './config.js';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,20,38,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,255,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}
function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 900) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.fillStyle = color; ctx.fillText(str, x, y);
  ctx.restore();
}

export function drawHUD(ctx, G) {
  const p = G.player;
  // Lap (top-left, huge) + position (top-right, huge).
  panel(ctx, 22, 20, 218, 96);
  text(ctx, `LAP ${clamp(p.lap, 1, TOTAL_LAPS)}/${TOTAL_LAPS}`, 42, 58, 52, '#ffffff');
  text(ctx, G.difficultyLabel, 44, 94, 19, '#7fe7ff');
  panel(ctx, W - 240, 20, 218, 96);
  text(ctx, ordinal(p.position), W - 131, 58, 58, p.position === 1 ? '#ffd23d' : '#ffffff', 'center');
  text(ctx, 'POSITION', W - 131, 94, 19, '#7fe7ff', 'center');
  // Timers (top-center).
  panel(ctx, W / 2 - 168, 20, 336, 78);
  text(ctx, `⏱ ${fmtTime(G.raceTime)}`, W / 2, 47, 36, '#ffffff', 'center');
  text(ctx, `LAP ${fmtTime(G.raceTime - p.lapStart)}   BEST ${fmtTime(p.bestLap)}`, W / 2, 79, 19, '#bfe9ff', 'center');
  drawLeaderboard(ctx, G);
  drawMinimap(ctx, G);
  drawSpeedo(ctx, G);
  drawItemSlot(ctx, G);
  if (p.drifting || p.driftCharge > 0) drawDriftMeter(ctx, G);
  if (p.shieldT > 0) text(ctx, '◍ SHIELD UP', W / 2, 128, 26, '#7fe7ff', 'center');
  if (p.boostT > 0) text(ctx, '≋ BOOST!', W / 2, p.shieldT > 0 ? 162 : 128, 28, '#3dc8ff', 'center');
  if (G.bannerT > 0 && G.banner) {
    const scale = 1 + clamp(G.bannerT - 1.9, 0, 0.35) * 0.7;
    ctx.save(); ctx.translate(W / 2, 238); ctx.scale(scale, scale);
    text(ctx, G.banner, 0, 0, 64, '#ffd23d', 'center');
    ctx.restore();
  }
  if (G.state === 'countdown') drawCountdown(ctx, G);
  if (G.state === 'paused') {
    ctx.fillStyle = 'rgba(5,12,26,0.62)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED', W / 2, H / 2 - 40, 76, '#ffffff', 'center');
    text(ctx, 'P / Esc resume · R restart · M mute', W / 2, H / 2 + 34, 27, '#bfe9ff', 'center');
  }
  if (G.muted) text(ctx, '🔇 MUTED (M)', W - 131, 140, 20, '#ffb3ab', 'center');
}

function drawLeaderboard(ctx, G) {
  const x = 22, y = 132, w = 196, rowH = 31;
  panel(ctx, x, y, w, rowH * 8 + 16, 14);
  G.standings.forEach((k, i) => {
    const ry = y + 24 + i * rowH;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,210,61,0.28)'; ctx.beginPath(); ctx.roundRect(x + 6, ry - 14, w - 12, 28, 8); ctx.fill(); }
    text(ctx, `${i + 1}.`, x + 16, ry, 21, '#7fe7ff');
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x + 52, ry, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, k.name, x + 68, ry, 21, k.isPlayer ? '#ffd23d' : '#ffffff');
    if (k.finished) text(ctx, '🏁', x + w - 24, ry, 19, '#fff', 'center');
    else if (k.item) text(ctx, ITEMS[k.item].icon, x + w - 24, ry, 19, '#ffe45e', 'center');
  });
}

function drawMinimap(ctx, G) {
  const x = 22, y = H - 196, w = 252, h = 174;
  panel(ctx, x, y, w, h, 16);
  text(ctx, '⚓ SALTWIND HARBOR', x + w / 2, y + 21, 17, '#7fe7ff', 'center');
  const sx = v => x + 18 + (v / 2700) * (w - 36);
  const sy = v => y + 38 + (v / 1900) * (h - 54);
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(227,201,143,0.9)'; ctx.lineWidth = 13;
  ctx.beginPath();
  G.track.pts.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#e8f2ff'; ctx.lineWidth = 6; ctx.stroke();
  // Shortcut on the minimap.
  ctx.strokeStyle = '#d6bd8a'; ctx.lineWidth = 4; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(sx(1760), sy(352)); ctx.lineTo(sx(2020), sy(520)); ctx.lineTo(sx(2226), sy(812)); ctx.stroke();
  ctx.setLineDash([]);
  const start = G.track.pts[0];
  ctx.fillStyle = '#ffd23d'; ctx.fillRect(sx(start.x) - 3, sy(start.y) - 8, 6, 16);
  for (const k of G.karts) {
    if (k.isPlayer) continue;
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0b1c30'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  const blink = Math.sin(G.time * 7) > -0.25;
  ctx.fillStyle = blink ? '#ffd23d' : '#ffffff';
  ctx.beginPath(); ctx.arc(sx(G.player.x), sy(G.player.y), 8.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#0b1c30'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

function drawSpeedo(ctx, G) {
  const kmh = Math.round(Math.abs(G.player.speed) * 0.36);
  const x = W - 240, y = H - 196;
  panel(ctx, x, y, 218, 82);
  // Right-align the number and left-align the unit with a fixed gap, so a
  // 3-digit speed never touches "km/h" (previously "116km/h" ran together).
  text(ctx, String(kmh), x + 130, y + 42, 54, kmh > 165 ? '#3dc8ff' : '#ffffff', 'right');
  text(ctx, 'km/h', x + 140, y + 50, 24, '#7fe7ff', 'left');
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 18, y + 64, 182, 10, 5); ctx.fill();
  const frac = clamp(Math.abs(G.player.speed) / 545, 0, 1);
  const g = ctx.createLinearGradient(x, 0, x + 218, 0);
  g.addColorStop(0, '#2ec4e6'); g.addColorStop(0.7, '#ffd23d'); g.addColorStop(1, '#ff5e3a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x + 18, y + 64, 182 * frac, 10, 5); ctx.fill();
}

function drawItemSlot(ctx, G) {
  const p = G.player, x = W - 264, y = H - 102;
  const pop = G.itemPopT > 0 ? 1 + G.itemPopT * 0.55 : 1;
  ctx.save(); ctx.translate(x + 121, y + 40); ctx.scale(pop, pop); ctx.translate(-(x + 121), -(y + 40));
  panel(ctx, x, y, 242, 80);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.fillStyle = 'rgba(255,210,61,0.22)';
    ctx.beginPath(); ctx.roundRect(x + 10, y + 10, 60, 60, 13); ctx.fill();
    text(ctx, item.icon, x + 40, y + 41, 40, item.color, 'center');
    text(ctx, item.name, x + 80, y + 30, 21, '#ffffff');
    text(ctx, 'SPACE / E to use', x + 80, y + 56, 16, '#7fe7ff');
  } else {
    text(ctx, '?', x + 40, y + 41, 38, 'rgba(255,255,255,0.4)', 'center');
    text(ctx, 'No item', x + 80, y + 30, 21, 'rgba(255,255,255,0.75)');
    text(ctx, 'Hit a ? box!', x + 80, y + 56, 16, '#7fe7ff');
  }
  ctx.restore();
}

function drawDriftMeter(ctx, G) {
  const p = G.player, w = 300, x = W / 2 - w / 2, y = H - 64;
  panel(ctx, x - 12, y - 26, w + 24, 56, 14);
  text(ctx, p.driftCharge > 1.15 ? '🔥 MAX TURBO!' : p.driftCharge > 0.45 ? '💙 MINI-TURBO READY' : 'DRIFT CHARGE…', W / 2, y - 8, 20,
    p.driftCharge > 1.15 ? '#ff9a3d' : '#7fe7ff', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, 13, 6); ctx.fill();
  const frac = clamp(p.driftCharge / 1.15, 0, 1);
  ctx.fillStyle = p.driftCharge > 1.15 ? '#ff9a3d' : p.driftCharge > 0.45 ? '#3dc8ff' : '#bfe9ff';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w * frac, 13, 6); ctx.fill();
}

function drawCountdown(ctx, G) {
  const n = Math.ceil(G.countT);
  const label = G.countT > 0.12 ? String(clamp(n, 1, 3)) : 'GO!';
  ctx.save();
  ctx.fillStyle = 'rgba(5,12,26,0.30)'; ctx.fillRect(0, 0, W, H);
  const frac = G.countT - Math.floor(G.countT);
  const scale = 1 + (1 - frac) * 0.25;
  ctx.translate(W / 2, H / 2 - 60); ctx.scale(scale, scale);
  text(ctx, label, 0, 0, 190, label === 'GO!' ? '#7ed957' : '#ffd23d', 'center');
  ctx.restore();
  text(ctx, '🏁 3 LAPS · 8 RACERS · FIRST TO THE FINISH 🏁', W / 2, H / 2 + 92, 30, '#ffffff', 'center');
}
