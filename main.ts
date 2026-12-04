// HELIO DRIFT — the entrypoint (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with buildDossier from the
// vendored make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program writes the same bytes on every run: it only copies files that
// are already in the repository and builds the dossier from them.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory itself is the grader's; never chmod it, only create
// and fill it. mkdirSync with recursive is a no-op when it already exists.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's caps, as the kit's scorer states them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: ' + err.message);
  console.error(listRefusals(out, caps).join('\n'));
  process.exitCode = 1;
}

// Every refusal buildDossier could make of the output, one line each, so a
// local run names the problem instead of stopping at the first one.
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const countEntries = (path: string): number => {
    let total = 0;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      total += 1;
      if (entry.isDirectory()) total += countEntries(join(path, entry.name));
    }
    return total;
  };
  const sumBytes = (path: string): number => {
    let total = 0;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) total += sumBytes(child);
      else if (entry.isFile()) total += lstatSync(child).size;
    }
    return total;
  };
  try {
    const entries = countEntries(gameDir);
    if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
    const bytes = sumBytes(gameDir);
    if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
    const indexSize = lstatSync(join(gameDir, 'index.html')).size;
    if (indexSize > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${indexSize} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  try {
    const shots = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(dir, 'screenshots', name)).size;
      if (size > DOSSIER_MAX_BYTES) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  void DOSSIER_MAX_IMAGES;
  void GAME_PATH_MAX_BYTES;
  return found;
}
