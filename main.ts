// LEXIFALL hand-in: copies game/ + screenshots/ into the output directory and
// writes dossier.json with the make.fun library so the scorer sees exactly
// what we ship.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(src, dst) {
  cpSync(src, dst, { recursive: true, force: true });
}

function main() {
  mkdirSync(outDir, { recursive: true });
  copyTree(join(here, 'game'), join(outDir, 'game'));
  copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`LEXIFALL hand-in written to ${outDir} (dossier.json ${dossier.length} bytes)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`LEXIFALL hand-in refused: ${err.message}`);
    if (err.limit) console.error(`  limit hit: ${err.limit}`);
    process.exitCode = 1;
  } else {
    console.error(`LEXIFALL hand-in failed: ${err && err.message ? err.message : err}`);
    process.exitCode = 1;
  }
}
