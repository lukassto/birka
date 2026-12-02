import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { build } from 'vite';
import type { FixtureLog } from '../../tests/fixtures/popup-app';

declare global {
  interface Window {
    /** Events of the fixture component, set by the bundled entry. */
    fixtureLog: FixtureLog;
  }
}

const ROOT = resolve(import.meta.dirname, '../..');
const APP = resolve(ROOT, 'tests/fixtures/popup-app.tsx');
const ENTRY = 'virtual:popup-fixture';

/** Any origin works: the page is served from memory, so these specs need no web server. */
const FIXTURE_ORIGIN = 'http://popup.birka.test';

type Mode = 'development' | 'production';
const bundles = new Map<Mode, Promise<string>>();

/** Bundles the fixture app from the library sources. Development keeps StrictMode checks alive. */
function bundle(mode: Mode): Promise<string> {
  let pending = bundles.get(mode);
  if (!pending) {
    pending = build({
      root: ROOT,
      configFile: false,
      logLevel: 'error',
      mode,
      define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
      plugins: [
        {
          name: 'popup-fixture-entry',
          resolveId: (id) => (id === ENTRY ? `\0${ENTRY}` : null),
          load: (id) =>
            id === `\0${ENTRY}`
              ? `import { mount } from ${JSON.stringify(APP)};\nwindow.fixtureLog = mount();`
              : null,
        },
      ],
      build: {
        write: false,
        minify: mode === 'production',
        rolldownOptions: { input: ENTRY, output: { format: 'iife' } },
      },
    }).then((result) => {
      const outputs = Array.isArray(result) ? result : [result];
      const chunk = outputs
        .flatMap((o) => ('output' in o ? o.output : []))
        .find((file) => file.type === 'chunk');
      if (chunk?.type !== 'chunk') throw new Error('The popup fixture did not build.');
      return chunk.code;
    });
    bundles.set(mode, pending);
  }
  return pending;
}

function html(script: string): string {
  const css = readFileSync(resolve(ROOT, 'src/ui/styles.css'), 'utf8');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>birka popup fixture</title>
<style>html { color-scheme: light; } body { margin: 0; font: 16px/1.4 system-ui, sans-serif; }</style>
<style data-birka>${css}</style></head><body><script>${script.replaceAll('</script', '<\\/script')}</script></body></html>`;
}

const FRAME = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>frame host</title></head>
<body style="margin:0"><div style="height:60px">Host page</div>
<iframe title="fixture" style="margin-left:50px;width:500px;height:420px;border:0" src="SRC"></iframe></body></html>`;

/**
 * Opens the popup fixture. `query` picks the scenario (see `readScenario` in the fixture app).
 * With `frame`, the fixture runs inside an iframe of a host page.
 */
export async function openFixture(
  page: Page,
  query = '',
  options: { mode?: Mode; frame?: boolean } = {},
): Promise<void> {
  const script = await bundle(options.mode ?? 'development');
  await page.route(`${FIXTURE_ORIGIN}/**`, (route) => {
    const url = new URL(route.request().url());
    const body =
      url.pathname === '/frame'
        ? FRAME.replace('SRC', `/app${url.search.replaceAll('"', '%22')}`)
        : html(script);
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body });
  });
  await page.goto(`${FIXTURE_ORIGIN}/${options.frame === true ? 'frame' : 'app'}?${query}`);
}
