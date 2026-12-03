// WORDSMITH — the hand-in program.
//
// The grader runs this file, and this file alone, to take the game in: it
// lifts the playable game (game/) and the screenshots (screenshots/) out of
// this repository, lays them in the output folder, and stamps the dossier
// there with the house library (vendor/makefun-game.ts). The dossier is what
// the judge reads, and the gate rebuilds it from the same files, so this
// program adds nothing of its own: the same files in, the same dossier out.
//
// It runs on Node 22 or later with nothing installed and no network:
//   node main.ts
// Away from the grader, MAKEFUN_OUTPUT_DIR takes the place of /output.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath as urlToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The caps the bounty gives buildDossier: the same numbers the gate uses. */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

/** The repository folders the hand-in carries across. */
const CARRIED_FOLDERS = ['game', 'screenshots'];

/** Where the hand-in goes: the folder the run names, else /output. */
function outputFolder(): string {
  const named = process.env.MAKEFUN_OUTPUT_DIR;
  return named === undefined || named === '' ? '/output' : named;
}

/** Clear one output folder of an earlier hand-in, then open it fresh. */
function clearFolder(path: string): void {
  rmSync(path, { recursive: true, force: true });
  mkdirSync(path, { recursive: true });
}

/** Lay one repository folder into the output folder, whole and untouched. */
function carryFolder(repoRoot: string, outDir: string, name: string): void {
  cpSync(join(repoRoot, name), join(outDir, name), { recursive: true });
}

/** The hand-in, start to finish. */
function handIn(): void {
  const repoRoot = dirname(urlToPath(import.meta.url));
  const outDir = outputFolder();
  for (const name of CARRIED_FOLDERS) {
    if (!existsSync(join(repoRoot, name))) throw new Error(`hand-in: ${name}/ is missing from the repository`);
  }
  mkdirSync(outDir, { recursive: true });
  for (const name of CARRIED_FOLDERS) {
    clearFolder(join(outDir, name));
    carryFolder(repoRoot, outDir, name);
  }
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`handed in ${CARRIED_FOLDERS.join(' and ')} — dossier ${dossier.length} bytes — to ${outDir}`);
}

handIn();
