// Saltwind Harbor Grand Prix — build entry.
// Copies game/ + screenshots/ into the output dir and writes dossier.json.
import { cpSync, mkdirSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Validate inputs before copying anything or writing dossier.json, so a
// broken entry fails loudly instead of producing a partial build.
function fail(message: string): never {
  console.error(`build validation failed: ${message}`);
  process.exit(1);
}

if (!existsSync(join(root, 'game', 'index.html'))) {
  fail('game/index.html is missing');
}

const shotsDir = join(root, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing');
const shots = readdirSync(shotsDir)
  .filter((name) => /\.(?:jpg|png)$/i.test(name))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  fail(`screenshots/ must contain 3-4 .jpg/.png files, found ${shots.length}`);
}
for (const name of shots) {
  const size = statSync(join(shotsDir, name)).size;
  if (size > 262144) {
    fail(`screenshots/${name} is ${size} bytes, over the 262144 byte limit`);
  }
}
console.log(`screenshots: ${shots.length} file(s) validated (${shots.join(', ')})`);

mkdirSync(out, { recursive: true });

for (const dir of ['game', 'screenshots']) {
  const src = join(root, dir);
  if (!existsSync(src)) throw new Error(`missing ${dir}/`);
  cpSync(src, join(out, dir), { recursive: true });
}

const dossier = buildDossier(root, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Saltwind Harbor Grand Prix built -> ${out} (game + screenshots + dossier.json)`);
