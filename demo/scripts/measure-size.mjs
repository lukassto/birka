// Measures the packed library the way users pay for it: minified and gzipped JS (size-limit, all
// dependencies bundled, react excluded) plus the gzipped stylesheet. Writes src/data/measured.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = resolve(demoDir, '..');
const STYLED_ENTRY = 'styled TagsInput (gzip)';

// size-limit exits non-zero when a budget is exceeded. The budgets are checked by `pnpm size`:
// here only the numbers matter, so the report is read from stdout either way.
function sizeReport() {
  try {
    return execFileSync('pnpm', ['exec', 'size-limit', '--json'], { cwd: rootDir, encoding: 'utf8' });
  } catch (error) {
    if (typeof error.stdout === 'string' && error.stdout.includes('[')) return error.stdout;
    throw error;
  }
}

const raw = sizeReport();
const entries = JSON.parse(raw.slice(raw.indexOf('[')));
const styled = entries.find((e) => e.name === STYLED_ENTRY);
if (!styled) throw new Error(`size-limit entry "${STYLED_ENTRY}" not found`);

const css = readFileSync(join(demoDir, 'node_modules', 'birka', 'dist', 'styles.css'));
const version = JSON.parse(readFileSync(join(demoDir, 'node_modules', 'birka', 'package.json'), 'utf8')).version;

const measured = {
  version,
  date: new Date().toISOString().slice(0, 10),
  jsGzipBytes: styled.size,
  cssGzipBytes: gzipSync(css).length,
};
writeFileSync(join(demoDir, 'src', 'data', 'measured.json'), `${JSON.stringify(measured, null, 2)}\n`);
console.log('measured', measured);
