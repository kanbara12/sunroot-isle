// Sunroot Isle's hand-in program: Node 22, standard library only.
// It copies the game and its screenshots into the output folder, then writes
// dossier.json with the kit's vendored library so the judge's view of the game
// matches what the scorer rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, applied here so an over-sized hand-in fails locally too.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });

const screenshots = join(output, 'screenshots');
mkdirSync(screenshots, { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), screenshots, { recursive: true });
}

writeFileSync(join(output, 'dossier.json'), buildDossier(output, CAPS));
console.log(`Sunroot Isle: wrote ${join(output, 'dossier.json')}`);
