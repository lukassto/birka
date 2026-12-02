import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'tsdown';

/**
 * The published stylesheet is the source without its comments and line breaks. The comments
 * explain the rules to maintainers and are a quarter of the gzipped file, which users would pay
 * for on every page.
 */
async function writeStylesheet(): Promise<void> {
  const source = await readFile('src/ui/styles.css', 'utf8');
  const lean = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // Line breaks after a brace, semicolon or comma carry no meaning. Any other one separates
    // two values, so it becomes a single space.
    .replace(/([{};,])\s*\n\s*/g, '$1')
    .replace(/\s*\n\s*/g, ' ');
  await mkdir('dist', { recursive: true });
  await writeFile('dist/styles.css', `${lean.trim()}\n`);
}

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    headless: 'src/headless.ts',
    core: 'src/core.ts',
    reorder: 'src/reorder.ts',
    history: 'src/history.ts',
    'async-validate': 'src/async-validate.ts',
    virtual: 'src/virtual.ts',
    groups: 'src/groups.ts',
    portal: 'src/portal.ts',
    'state-reducer': 'src/state-reducer.ts',
    'locales/en': 'src/locales/en.ts',
    'locales/de': 'src/locales/de.ts',
    'locales/ru': 'src/locales/ru.ts',
  },
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  clean: true,
  unbundle: true,
  sourcemap: false,
  inputOptions: {
    // 'use client' is preserved per file in unbundled output; silence the generic bundler warning.
    onLog(level, log, defaultHandler) {
      if (log.code === 'MODULE_LEVEL_DIRECTIVE') return;
      defaultHandler(level, log);
    },
  },
  deps: { neverBundle: ['react', 'react-dom', 'react/jsx-runtime'] },
  onSuccess: writeStylesheet,
});
