// Packs the library exactly as `npm publish` would and unpacks it into demo/node_modules/birka,
// so the demo (and the e2e suite) exercise the tarball users get, not the sources.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = resolve(demoDir, '..');
const target = join(demoDir, 'node_modules', 'birka');
const work = mkdtempSync(join(tmpdir(), 'birka-pack-'));

try {
  execFileSync('pnpm', ['pack', '--pack-destination', work], { cwd: rootDir, stdio: 'inherit' });
  const tarball = readdirSync(work).find((f) => f.endsWith('.tgz'));
  if (!tarball) throw new Error('pnpm pack produced no tarball');
  execFileSync('tar', ['-xzf', join(work, tarball), '-C', work]);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  cpSync(join(work, 'package'), target, { recursive: true });
  console.log(`birka unpacked from ${tarball} into ${target}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
