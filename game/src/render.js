// Rendering: sunset-neon harbor, spline circuit, karts, particles, pickups.
import { W, H, TRACK_WIDTH, clamp, TAU } from './config.js';
import { pointAt, SHORTCUT, SHORTCUT_WIDTH, N } from './track.js';

function tracePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}
function strokeTrack(ctx, pts, width, style, dash = null) {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = style; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  tracePath(ctx, pts); ctx.stroke(); ctx.restore();
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

export function drawWorld(ctx, G) {
  const cam = G.camera, t = G.time;
  // --- Water (screen space gradient, world-space wave glints) ---
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a4d68'); grad.addColorStop(0.55, '#0e7490'); grad.addColorStop(1, '#155e75');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  const view = { x0: cam.x - W / 2 / cam.zoom - 80, x1: cam.x + W / 2 / cam.zoom + 80,
                 y0: cam.y - H / 2 / cam.zoom - 80, y1: cam.y + H / 2 / cam.zoom + 80 };
  // Sunset reflection band + animated wave dashes (deterministic grid hash).
  ctx.strokeStyle = 'rgba(255,190,120,0.20)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let gx = Math.floor(view.x0 / 130); gx * 130 < view.x1; gx++)
    for (let gy = Math.floor(view.y0 / 96); gy * 96 < view.y1; gy++) {
      const hsh = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5, frac = hsh - Math.floor(hsh);
      const x = gx * 130 + frac * 80 + Math.sin(t * 1.3 + gy) * 7, y = gy * 96 + frac * 46;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + frac * 30, y); ctx.stroke();
    }
  ctx.strokeStyle = 'rgba(160,235,255,0.16)';
  for (let gx = Math.floor(view.x0 / 170); gx * 170 < view.x1; gx++)
    for (let gy = Math.floor(view.y0 / 140); gy * 140 < view.y1; gy++) {
      const hsh = Math.sin(gx * 269.5 + gy * 183.3) * 28001.8, frac = hsh - Math.floor(hsh);
      const x = gx * 170 + frac * 110, y = gy * 140 + frac * 70 + Math.cos(t + gx) * 5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 34, y); ctx.stroke();
    }

  const pts = G.track.pts;
  // --- Island landmass, sand rim, promenade ---
  strokeTrack(ctx, pts, TRACK_WIDTH + 372, '#c9a86a');
  strokeTrack(ctx, pts, TRACK_WIDTH + 336, '#e3c98f');
  strokeTrack(ctx, pts, TRACK_WIDTH + 272, '#3f7d5a');            // grass
  strokeTrack(ctx, pts, TRACK_WIDTH + 236, '#8a7f72');            // harbor pavement
  strokeTrack(ctx, pts, TRACK_WIDTH + 196, '#6f7d84');            // dock apron
  // Gravel shortcut (under the asphalt joins).
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = '#b39b6d'; ctx.lineWidth = SHORTCUT_WIDTH + 16;
  ctx.beginPath(); ctx.moveTo(...SHORTCUT[0]); ctx.lineTo(...SHORTCUT[1]); ctx.lineTo(...SHORTCUT[2]); ctx.stroke();
  ctx.strokeStyle = '#d6bd8a'; ctx.lineWidth = SHORTCUT_WIDTH; ctx.stroke();
  ctx.strokeStyle = 'rgba(120,90,50,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([14, 18]); ctx.stroke();
  ctx.restore();
  drawShortcutSign(ctx, t);
  // --- Kerbs, edge lines, asphalt ---
  strokeTrack(ctx, pts, TRACK_WIDTH + 26, '#d63a2f');
  strokeTrack(ctx, pts, TRACK_WIDTH + 26, '#f4f6f8', [46, 46]);
  strokeTrack(ctx, pts, TRACK_WIDTH + 6, '#f8fafc');
  const asphalt = ctx.createLinearGradient(0, 0, 2700, 1900);
  asphalt.addColorStop(0, '#39424e'); asphalt.addColorStop(0.5, '#454f5c'); asphalt.addColorStop(1, '#333c47');
  strokeTrack(ctx, pts, TRACK_WIDTH, asphalt);
  // Asphalt texture flecks + center dashes + direction chevrons.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < N; i += 3) {
    const p = pts[i], off = Math.sin(i * 12.9898) * 62;
    ctx.fillRect(p.x + p.nx * off, p.y + p.ny * off, 5, 3);
  }
  strokeTrack(ctx, pts, 5, 'rgba(255,230,150,0.75)', [34, 42]);
  for (let i = 30; i < N; i += 75) {
    const p = pointAt(G.track, i, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -17); ctx.lineTo(-1, 0); ctx.lineTo(-8, 17); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawSkids(ctx, G);
  drawStartLine(ctx, G);
  for (const pad of G.pads) drawBoostPad(ctx, pad, t);
  drawDecor(ctx, G, view, 'under');
  for (const box of G.boxes) if (box.taken <= 0) drawItemBox(ctx, G, box, t);
  for (const mine of G.mines) drawMine(ctx, mine, t);
  // Karts sorted so lower ones overlap naturally.
  for (const kart of [...G.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, G, kart, t);
  for (const gull of G.gulls) drawGull(ctx, gull, t);
  drawParticles(ctx, G);
  drawDecor(ctx, G, view, 'over');
  ctx.restore();
  // Sunset vignette + warm glow.
  const vg = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.35, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(255,170,90,0.07)'); vg.addColorStop(1, 'rgba(10,16,48,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function drawShortcutSign(ctx, t) {
  const [x, y] = [1992, 452];
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.62);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, -86, -20, 178, 44, 8); ctx.fill();
  ctx.fillStyle = '#8a5a1e'; rr(ctx, -90, -26, 178, 44, 8); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3; rr(ctx, -90, -26, 178, 44, 8); ctx.stroke();
  ctx.fillStyle = '#fff7dd'; ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⛏ SHORTCUT', -1, -3);
  ctx.restore();
  // Cones marking the gravel entry.
  for (let i = 0; i < 4; i++) drawCone(ctx, 1748 + i * 30, 398 + i * 26);
}
function drawCone(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(2, 8, 11, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff6b2e'; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 9); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-6, -2, 12, 5);
  ctx.restore();
}

function drawSkids(ctx, G) {
  ctx.save(); ctx.fillStyle = 'rgba(12,14,18,0.5)';
  for (const s of G.skids) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    ctx.globalAlpha = clamp(s.ttl / 6, 0, 1) * 0.55; ctx.fillRect(-9, -3, 18, 6); ctx.restore();
  }
  ctx.restore();
}

function drawStartLine(ctx, G) {
  const p = pointAt(G.track, 0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const rows = 8, cell = TRACK_WIDTH / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#f8fafc';
    ctx.fillRect(c * cell * 0.9 - cell * 0.9, -TRACK_WIDTH / 2 + r * cell, cell * 0.9, cell);
  }
  ctx.restore();
  // Gantry banner across the line.
  const a = pointAt(G.track, 0, TRACK_WIDTH / 2 + 26), b = pointAt(G.track, 0, -TRACK_WIDTH / 2 - 26);
  ctx.save();
  ctx.strokeStyle = '#1f2a3a'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y); ctx.stroke();
  for (const post of [a, b]) {
    ctx.fillStyle = '#24344a'; ctx.beginPath(); ctx.arc(post.x, post.y, 15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(post.x, post.y, 7, 0, TAU); ctx.fill();
  }
  ctx.translate(p.x, p.y); ctx.rotate(p.angle + Math.PI / 2);
  const bw = TRACK_WIDTH + 64;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -bw / 2 + 5, -24, bw, 52, 10); ctx.fill();
  const bg = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  bg.addColorStop(0, '#0b5e78'); bg.addColorStop(0.5, '#12809e'); bg.addColorStop(1, '#0b5e78');
  ctx.fillStyle = bg; rr(ctx, -bw / 2, -30, bw, 52, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 4; rr(ctx, -bw / 2, -30, bw, 52, 10); ctx.stroke();
  ctx.fillStyle = '#fff7dd'; ctx.font = '900 31px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⚓ SALTWIND HARBOR ⚓', 0, -3);
  ctx.restore();
}

function drawBoostPad(ctx, pad, t) {
  if (pad.x == null) return;
  ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle || 0);
  const pulse = 0.75 + Math.sin(t * 7 + pad.idx) * 0.25;
  ctx.shadowColor = '#19c8e8'; ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = `rgba(20,160,200,${0.55 * pulse})`; rr(ctx, -34, -30, 68, 60, 10); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#bffbff';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); const x = -22 + i * 20;
    ctx.moveTo(x + 13, 0); ctx.lineTo(x - 6, -19); ctx.lineTo(x + 1, 0); ctx.lineTo(x - 6, 19); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawItemBox(ctx, G, box, t) {
  const p = pointAt(G.track, box.idx, box.lane);
  const bob = Math.sin(t * 3.2 + box.spin) * 6, s = 1 + Math.sin(t * 4 + box.spin) * 0.07;
  ctx.save(); ctx.translate(p.x, p.y + bob); ctx.scale(s, s); ctx.rotate(Math.sin(t * 2 + box.spin) * 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 30 - bob, 24, 8, 0, 0, TAU); ctx.fill();
  ctx.shadowColor = '#ffd23d'; ctx.shadowBlur = 22;
  const g = ctx.createLinearGradient(-24, -24, 24, 24);
  g.addColorStop(0, '#ffe45e'); g.addColorStop(0.5, '#ffb02e'); g.addColorStop(1, '#ff7a3d');
  ctx.fillStyle = g; rr(ctx, -25, -25, 50, 50, 11); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 4; rr(ctx, -25, -25, 50, 50, 11); ctx.stroke();
  ctx.fillStyle = '#7c2d12'; ctx.font = '900 36px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 2);
  ctx.restore();
}

function drawMine(ctx, mine, t) {
  ctx.save(); ctx.translate(mine.x, mine.y);
  const blink = Math.sin(t * 9 + mine.phase) > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(2, 7, 19, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff5fa2'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a11c63'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = blink ? '#ffe45e' : '#ffffff'; ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✸', 0, 1);
  ctx.restore();
}

function drawGull(ctx, gull, t) {
  const flap = Math.sin(t * 22 + gull.phase) * 0.85;
  ctx.save(); ctx.translate(gull.x, gull.y); ctx.rotate(Math.atan2(gull.vy, gull.vx));
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(-4, 16, 22, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.save(); ctx.rotate(side * (0.5 + flap * 0.55));
    ctx.beginPath(); ctx.ellipse(2, side * 20, 9, 21, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 10, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(18, 0, 8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.moveTo(25, -3); ctx.lineTo(38, 0); ctx.lineTo(25, 3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#14181f'; ctx.beginPath(); ctx.arc(20, -3, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, G, kart, t) {
  ctx.save(); ctx.translate(kart.x, kart.y);
  // Ground shadow + name plate (AI) drawn unrotated.
  ctx.fillStyle = 'rgba(5,10,20,0.38)';
  ctx.beginPath(); ctx.ellipse(4, 9, 30, 19, kart.angle, 0, TAU); ctx.fill();
  if (kart.isPlayer) { // pulsing ring so the player is always findable
    ctx.strokeStyle = `rgba(255,210,61,${0.65 + Math.sin(t * 5) * 0.3})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 2, 37, 27, kart.angle, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath(); ctx.moveTo(0, -52 + Math.sin(t * 5) * 4); ctx.lineTo(-10, -66 + Math.sin(t * 5) * 4); ctx.lineTo(10, -66 + Math.sin(t * 5) * 4); ctx.closePath(); ctx.fill();
  }
  ctx.rotate(kart.angle);
  const lean = clamp(kart.steerVis || 0, -1, 1) * 0.06 + (kart.drifting ? kart.driftDir * 0.16 : 0);
  ctx.rotate(lean);
  // Wheels.
  ctx.fillStyle = '#14181f';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) { rr(ctx, wx - 8, wy - 6, 16, 12, 5); ctx.fill(); }
  ctx.fillStyle = '#39424e';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) { ctx.beginPath(); ctx.arc(wx, wy, 4, 0, TAU); ctx.fill(); }
  // Spoiler.
  ctx.fillStyle = kart.accent; rr(ctx, -30, -20, 9, 40, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Body with sunset sheen.
  const bg = ctx.createLinearGradient(0, -20, 0, 20);
  bg.addColorStop(0, kart.color); bg.addColorStop(1, kart.accent);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -15, 12, -17); ctx.lineTo(-16, -18);
  ctx.quadraticCurveTo(-27, -16, -27, 0); ctx.quadraticCurveTo(-27, 16, -16, 18);
  ctx.lineTo(12, 17); ctx.quadraticCurveTo(28, 15, 30, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,28,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; rr(ctx, 6, -6, 19, 12, 6); ctx.fill();      // nose stripe
  ctx.fillStyle = '#14181f'; ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(String(kart.number), 15, 1);
  // Seat + driver: suit, helmet, visor, arms to the wheel.
  ctx.fillStyle = '#1f2a3a'; rr(ctx, -17, -11, 20, 22, 7); ctx.fill();
  ctx.strokeStyle = kart.accent; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(7, -6); ctx.moveTo(-4, 9); ctx.lineTo(7, 6); ctx.stroke();
  ctx.strokeStyle = '#14181f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(8, 0, 7, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = kart.helmet; ctx.beginPath(); ctx.arc(-6, 0, 11.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,28,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = kart.accent; rr(ctx, -15, -3.5, 19, 7, 3.5); ctx.fill();             // helmet stripe
  ctx.fillStyle = '#123a5c'; rr(ctx, 0, -8, 8, 16, 4); ctx.fill();                     // visor
  ctx.fillStyle = 'rgba(180,235,255,0.85)'; rr(ctx, 3, -6, 3, 7, 1.5); ctx.fill();
  ctx.restore();
  // Bubble shield + name plate.
  if (kart.shieldT > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    const r = 43 + Math.sin(t * 6) * 3;
    const sg = ctx.createRadialGradient(-12, -14, 6, 0, 0, r);
    sg.addColorStop(0, 'rgba(220,250,255,0.5)'); sg.addColorStop(0.75, 'rgba(110,220,255,0.16)'); sg.addColorStop(1, 'rgba(110,220,255,0.45)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(190,245,255,0.9)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-15, -19, 11, 6, -0.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (!kart.isPlayer) {
    ctx.save(); ctx.translate(kart.x, kart.y - 46);
    ctx.font = '900 16px system-ui, sans-serif';
    const w = ctx.measureText(kart.name).width + 18;
    ctx.fillStyle = 'rgba(8,18,34,0.72)'; rr(ctx, -w / 2, -13, w, 25, 12); ctx.fill();
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(-w / 2 + 13, 0, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(kart.name, 6, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = clamp(1 - p.life / p.ttl, 0, 1);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y);
    if (p.shape === 'puff') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.size * (1.6 - a * 0.6), 0, TAU); ctx.fill(); }
    else if (p.shape === 'rect') { ctx.rotate(p.rot || 0); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); }
    else if (p.shape === 'star') { ctx.fillStyle = p.color; ctx.font = `900 ${p.size * 3}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('★', 0, 0); }
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.size * a + 1, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}

function drawDecor(ctx, G, view, layer) {
  const t = G.time;
  for (const d of G.decor) {
    if (d.x < view.x0 - 160 || d.x > view.x1 + 160 || d.y < view.y0 - 160 || d.y > view.y1 + 160) continue;
    const over = d.kind === 'lighthouse' || d.kind === 'lamp' || d.kind === 'tree';
    if ((layer === 'over') !== over) continue;
    ctx.save(); ctx.translate(d.x, d.y);
    if (d.kind === 'container') {
      ctx.rotate(d.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, -52, -20, 112, 48, 5); ctx.fill();
      ctx.fillStyle = d.color; rr(ctx, -56, -26, 112, 48, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; rr(ctx, -56, -26, 112, 48, 5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 4;
      for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 12, -24); ctx.lineTo(i * 12, 20); ctx.stroke(); }
      if (d.stack) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(ctx, -40, -38, 80, 20, 4); ctx.fill(); }
    } else if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(5, 8, d.r, d.r * 0.55, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-3, -4, 6, 13);
      const greens = ['#2e7d4f', '#35945e', '#27804a'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[i];
        ctx.beginPath(); ctx.arc((i - 1) * d.r * 0.45, -d.r * 0.35 + (i % 2) * 5, d.r * (0.72 - i * 0.1), 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,120,0.35)';
      ctx.beginPath(); ctx.arc(-d.r * 0.35, -d.r * 0.62, d.r * 0.34, 0, TAU); ctx.fill();
    } else if (d.kind === 'stall') {
      ctx.rotate(d.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, -34, -18, 74, 44, 6); ctx.fill();
      ctx.fillStyle = '#7a5a36'; rr(ctx, -38, -24, 74, 44, 6); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : d.color; ctx.fillRect(-38 + i * 15, -26, 15, 30); }
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(-16, 12, 6, 0, TAU); ctx.arc(4, 13, 6, 0, TAU); ctx.arc(22, 11, 6, 0, TAU); ctx.fill();
    } else if (d.kind === 'lamp') {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
      glow.addColorStop(0, 'rgba(255,214,120,0.5)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.fill();
      ctx.fillStyle = '#24344a'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    } else if (d.kind === 'boat') {
      ctx.rotate(d.rot); ctx.translate(0, Math.sin(t * 1.4 + d.phase) * 4);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(4, 10, 52, 18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.moveTo(58, 0); ctx.quadraticCurveTo(30, -20, -38, -17); ctx.lineTo(-50, 0);
      ctx.quadraticCurveTo(-38, 17, 30, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4e9d4'; rr(ctx, -26, -11, 42, 22, 6); ctx.fill();
      ctx.strokeStyle = '#5b4326'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8, -34); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.moveTo(10, -34); ctx.lineTo(10, -4); ctx.lineTo(34, -4); ctx.closePath(); ctx.fill();
    } else if (d.kind === 'buoy') {
      const bob = Math.sin(t * 2.2 + d.phase) * 3;
      ctx.translate(0, bob);
      ctx.strokeStyle = 'rgba(180,240,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 4, 17 + Math.sin(t * 2.2 + d.phase) * 3, 7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e63b2e'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-10, -3, 20, 6);
    } else if (d.kind === 'lighthouse') {
      const beam = t * 0.55 + d.x;
      const bg2 = ctx.createRadialGradient(0, 0, 10, 0, 0, 330);
      bg2.addColorStop(0, 'rgba(255,240,180,0.34)'); bg2.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.save(); ctx.rotate(beam); ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, -52); ctx.lineTo(330, 52); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(7, 12, 36, 18, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#e63b2e' : '#f8fafc';
        ctx.beginPath(); ctx.arc(0, 0, 34 - i * 5, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#24344a'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}
