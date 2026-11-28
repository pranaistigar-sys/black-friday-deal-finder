// DealHound — a Black Friday deal finder for make.fun's
// black-friday-deal-finder-01 bounty. Node 22, standard library only.
//
// What this program does: it hands the site in. It copies the site's
// static files (app/) and the screenshots of the site running
// (screenshots/) into the output directory, then writes dossier.json —
// the summary the judge reads — with the vendored make.fun library
// (vendor/makefun-frontend.ts, the kit's copy, unchanged).
//
// The grader runs this program twice and both runs must write the same
// bytes. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'app'), join(outDir, 'app'), { recursive: true });

const shotsOut = join(outDir, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), shotsOut, { recursive: true });
}

// The gate's own caps, as the kit's scorer states them: at most 4
// screenshots of 256 KiB each, app/ at most 993 files and 16 MiB, and
// the dossier text at most 160 KiB. The dossier must be byte for byte
// what buildDossier writes, so it is written here and nowhere else.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
