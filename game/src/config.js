// Saltwind Harbor Grand Prix — shared constants & tiny utilities.
export const W = 1280, H = 800;
export const TRACK_NAME = 'Saltwind Harbor Circuit';
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 168;               // asphalt width (world units)
export const WORLD = { w: 2700, h: 1900 };

export const DIFFICULTIES = {
  cruise:    { label: 'Cruise',     aiSpeed: 0.86, aiSkill: 0.55, rubber: 0.05, blurb: 'Relaxed harbor cruise' },
  grandprix: { label: 'Grand Prix', aiSpeed: 0.95, aiSkill: 0.78, rubber: 0.07, blurb: 'A fair, fast race' },
  tempest:   { label: 'Tempest',    aiSpeed: 1.03, aiSkill: 0.95, rubber: 0.09, blurb: 'Storm-fast rivals' },
};

export const RACERS = [
  { name: 'YOU',     color: '#ffcf3f', accent: '#e63b2e', helmet: '#ffffff', number: 1 },
  { name: 'MARINA',  color: '#2ec4e6', accent: '#0b5e78', helmet: '#ffef9f', number: 7 },
  { name: 'CAPTAIN', color: '#e63b2e', accent: '#7c140c', helmet: '#ffffff', number: 3 },
  { name: 'PEARL',   color: '#ff8fc7', accent: '#a11c63', helmet: '#ffffff', number: 9 },
  { name: 'BRUNO',   color: '#7ed957', accent: '#2c6e1e', helmet: '#222222', number: 5 },
  { name: 'SIRENA',  color: '#9b6bff', accent: '#4a2396', helmet: '#ffe6ff', number: 8 },
  { name: 'OTTO',    color: '#ff8a3d', accent: '#8a3d05', helmet: '#123a5c', number: 4 },
  { name: 'LUNA',    color: '#e8f2ff', accent: '#2b5ea7', helmet: '#2b5ea7', number: 6 },
];

export const ITEMS = {
  boost:  { name: 'Tide Boost',    icon: '≋', color: '#19c8e8', desc: 'A wave of speed!' },
  shield: { name: 'Bubble Shield', icon: '◍', color: '#7fe7ff', desc: 'Blocks one hit' },
  mine:   { name: 'Confetti Mine', icon: '✸', color: '#ff5fa2', desc: 'Drop it behind you' },
  gull:   { name: 'Seagull Swoop', icon: '🕊', color: '#ffffff', desc: 'Homes in ahead' },
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export function angleDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }
export function spawnParticle(G, p) { if (G.particles.length < 900) G.particles.push({ life: 0, ...p }); }
export function burst(G, x, y, colors, n = 26, speed = 220, size = 5, gravity = 300) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.9);
    spawnParticle(G, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, ttl: 0.7 + Math.random() * 0.8,
      size: size * (0.6 + Math.random()), color: colors[i % colors.length], gravity, shape: 'rect', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14 });
  }
}
