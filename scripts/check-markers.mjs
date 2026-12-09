// Release gate: fails if any unresolved owner marker is left in the app.
// The markers are spelled in pieces here so this file never matches itself.
//   VERIFY = a citation the owner still has to check
//   LINK   = a support link the owner still has to fill in
// Runs on EAS builds (app/package.json "eas-build-post-install") but only
// blocks the production profile, so dev and preview builds still work; and
// locally with `npm run check:markers` or RELEASE=1 ./scripts/regression-greps.sh.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.EAS_BUILD && process.env.EAS_BUILD_PROFILE !== 'production') process.exit(0);

const APP = fileURLToPath(new URL('../app/', import.meta.url));
const MARKERS = ['[VERIFY ' + 'SOURCE]', 'LINK ' + 'PLACEHOLDER'];
const SKIP = new Set(['node_modules', '__tests__', 'ios', 'android', 'dist', '.expo']);

const hits = [];
const walk = (p) => {
  if (statSync(p).isDirectory()) {
    for (const f of readdirSync(p)) if (!SKIP.has(f)) walk(join(p, f));
    return;
  }
  if (!/\.(js|jsx|ts|tsx|json)$/.test(p)) return;
  readFileSync(p, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const m of MARKERS) if (line.includes(m)) hits.push(`${relative(join(APP, '..'), p)}:${i + 1}  [marker] ${m} still in the app`);
    });
};
walk(APP);

if (hits.length) {
  console.log(hits.join('\n'));
  process.exit(1);
}
