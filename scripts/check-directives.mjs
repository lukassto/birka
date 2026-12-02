// Verifies that 'use client' survived the build in every file that uses React state or effects.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../dist', import.meta.url).pathname;
const usesReactState = /from "react"/;
const failures = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.js')) check(path);
  }
}

function check(path) {
  const source = readFileSync(path, 'utf8');
  const hooks =
    /\b(useState|useEffect|useRef|useMemo|useCallback|useId|forwardRef|useLayoutEffect)\b/;
  if (usesReactState.test(source) && hooks.test(source) && !source.startsWith('"use client"')) {
    failures.push(path);
  }
}

walk(root);
if (failures.length > 0) {
  console.error(`Missing 'use client' in:\n${failures.join('\n')}`);
  process.exit(1);
}
console.log("'use client' directives are intact.");
