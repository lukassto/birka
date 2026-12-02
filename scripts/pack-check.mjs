// Packs the tarball and verifies its contents against the package exports and an allowlist.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAX_PACKED_BYTES = 150_000;
const MAX_CSS_GZIP_BYTES = 4_000;
const ALLOWED = [
  /^dist\//,
  /^package\.json$/,
  /^README\.md$/,
  /^LICENSE$/,
  /^CHANGELOG\.md$/,
  /^NOTICE$/,
];
const FORBIDDEN = [/\.map$/, /^src\//, /^tests\//, /\.test\./, /^\.env/, /node_modules/];

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const dest = mkdtempSync(join(tmpdir(), 'birka-pack-'));
const failures = [];

try {
  const out = execFileSync(
    'npm',
    ['pack', '--json', '--ignore-scripts', '--pack-destination', dest],
    { encoding: 'utf8' },
  );
  const [info] = JSON.parse(out);
  const files = new Set(info.files.map((f) => f.path));

  for (const file of files) {
    if (!ALLOWED.some((re) => re.test(file))) failures.push(`unexpected file: ${file}`);
    if (FORBIDDEN.some((re) => re.test(file))) failures.push(`forbidden file: ${file}`);
  }

  const targets = [];
  const collect = (value) => {
    if (typeof value === 'string') targets.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  collect(pkg.exports);
  [pkg.main, pkg.module, pkg.types].forEach((t) => t && targets.push(t));
  for (const target of targets) {
    if (!files.has(target.replace(/^\.\//, '')))
      failures.push(`export target missing in tarball: ${target}`);
  }

  for (const required of ['package.json', 'dist/styles.css']) {
    if (!files.has(required)) failures.push(`required file missing: ${required}`);
  }
  if (info.size > MAX_PACKED_BYTES) failures.push(`tarball too large: ${info.size} bytes`);

  const css = gzipSync(readFileSync(new URL('../dist/styles.css', import.meta.url))).length;
  if (css > MAX_CSS_GZIP_BYTES) failures.push(`styles.css too large: ${css} bytes gzip`);

  console.log(`${info.name}@${info.version}: ${files.size} files, ${info.size} bytes packed`);
} finally {
  rmSync(dest, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('pack:check passed');
