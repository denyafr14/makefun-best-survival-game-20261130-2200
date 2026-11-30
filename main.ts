// WILDHOLLOW — the hand-in program (Node 22, standard library only). It copies the
// game and its screenshots beside this file into /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library. Run it outside the
// grader with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice and both runs must write the same bytes.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// A clean slate each run: stale files from an earlier run must never leak into the entry.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's caps, as this competition's gate states them. text_max_bytes is the
// only one that shapes the dossier's bytes; the rest refuse an entry the scorer
// would refuse, so a local run fails loudly here instead of on the server.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const gameFiles = readdirSync(join(outDir, 'game'), { recursive: true });
  const shotFiles = existsSync(join(outDir, 'screenshots'))
    ? readdirSync(join(outDir, 'screenshots'))
    : [];
  console.log(`wrote dossier.json (${dossier.length} bytes) from ${gameFiles.length} game entries and ${shotFiles.length} screenshots`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first thing it refuses; the report below lists
  // every refusal it can find, so one run shows all the fixes at once.
  console.error(describeRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---- what buildDossier would refuse, in full ----

type Problem = string;

const fmt = (v: number): string => v.toLocaleString('en-US');

function readDir(path: string, shown: string, problems: Problem[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`${shown} cannot be listed`);
    return [];
  }
}

function checkGameTree(dir: string, caps: DossierCaps, problems: Problem[]): void {
  const gameDir = join(dir, 'game');
  let isDir = false;
  try {
    isDir = lstatSync(gameDir).isDirectory();
  } catch {
    isDir = false;
  }
  if (!isDir) {
    problems.push('game/ is missing or is not a directory (it holds the static game, index.html at its root)');
    return;
  }
  const files: { rel: string; bytes: number }[] = [];
  const dirs: string[] = [];
  let entries = 0;
  const topCounts = new Map<string, number>();
  const queue = [''];
  while (queue.length > 0) {
    const rel = queue.pop()!;
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const e of readDir(rel === '' ? gameDir : join(gameDir, rel), shown, problems)) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(p) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        problems.push(`game/${p} has a path of ${fmt(Buffer.byteLength(p))} bytes (max ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
      }
      entries++;
      const top = p.split('/')[0]!;
      topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
      const st = lstatSync(join(gameDir, p));
      if (st.isDirectory()) {
        dirs.push(p);
        queue.push(p);
      } else if (st.isFile()) {
        files.push({ rel: p, bytes: st.size });
      } else {
        problems.push(`game/${p} is a link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > caps.game_max_files) {
    const biggest = [...topCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    problems.push(
      `game/ holds ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})` +
        (biggest.length ? `; most in ${biggest.map(([t, n]) => `game/${t}/ (${fmt(n)})`).join(', ')}` : ''),
    );
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > caps.game_max_bytes) {
    const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
    problems.push(
      `game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(caps.game_max_bytes)})` +
        `; largest: ${largest.map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`).join(', ')}`,
    );
  }
  if (dirs.includes('index.html')) {
    problems.push('game/index.html is a directory, not the page');
  } else {
    const index = files.find((f) => f.rel === 'index.html');
    if (!index) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }
}

function checkShots(dir: string, caps: DossierCaps, problems: Problem[]): void {
  const shotsDir = join(dir, 'screenshots');
  let isDir = false;
  try {
    isDir = lstatSync(shotsDir).isDirectory();
  } catch {
    isDir = false;
  }
  if (!isDir) {
    problems.push('screenshots/ is missing or is not a directory (it holds the game screenshots, the first by name the cover)');
    return;
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const names = readDir(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    problems.push(`screenshots/ holds ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      problems.push(`screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

function describeRefusals(dir: string, caps: DossierCaps, err: Error): string {
  const problems: Problem[] = [];
  try {
    checkGameTree(dir, caps, problems);
    checkShots(dir, caps, problems);
  } catch {
    // A file that vanished mid-walk: buildDossier's own words still name the refusal.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
