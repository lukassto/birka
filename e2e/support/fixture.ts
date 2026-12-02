import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { build } from 'vite';

const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));
// Not a file on disk: the plugin below answers for this path, so nothing is written anywhere.
const ENTRY = path('./fixture-entry.js');

/**
 * Bundles a fixture component from `tests/fixtures` together with the library sources and the
 * stylesheet. These specs test the library itself in real engines, so they must not wait for or
 * depend on the demo site.
 */
async function bundle(file: string, component: string): Promise<{ js: string; css: string }> {
  const source = [
    `import { createElement } from 'react';`,
    `import { createRoot } from 'react-dom/client';`,
    `import { ${component} } from ${JSON.stringify(path(`../../tests/fixtures/${file}`))};`,
    `import ${JSON.stringify(path('../../src/ui/styles.css'))};`,
    `createRoot(document.getElementById('root')).render(createElement(${component}));`,
  ].join('\n');
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'birka-fixture-entry',
        enforce: 'pre',
        resolveId: (id) => (id === ENTRY ? ENTRY : null),
        load: (id) => (id === ENTRY ? source : null),
      },
    ],
    build: {
      write: false,
      minify: false,
      cssCodeSplit: false,
      lib: { entry: ENTRY, formats: ['iife'], name: 'fixture', fileName: 'fixture' },
    },
  });
  const outputs = (Array.isArray(out) ? out : [out]).flatMap((o) => ('output' in o ? o.output : []));
  let js = '';
  let css = '';
  for (const item of outputs) {
    if (item.type === 'chunk') js += item.code;
    else if (item.fileName.endsWith('.css')) css += String(item.source);
  }
  return { js, css };
}

const cache = new Map<string, Promise<{ js: string; css: string }>>();

/** Opens a blank page that renders the fixture component. Built once per worker. */
export async function mountFixture(
  page: Page,
  file: string,
  component: string,
  html: { dir?: 'ltr' | 'rtl'; lang?: string } = {},
): Promise<void> {
  const key = `${file}#${component}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = bundle(file, component);
    cache.set(key, pending);
  }
  const { js, css } = await pending;
  await page.setContent(
    `<!doctype html><html lang="${html.lang ?? 'en'}" dir="${html.dir ?? 'ltr'}"><head><meta charset="utf-8">` +
      `<title>birka fixture</title><style>:root{color-scheme:light dark}body{font-family:system-ui,sans-serif;background:Canvas;color:CanvasText}</style>` +
      `<style>${css}</style></head><body><div id="root"></div></body></html>`,
  );
  await page.addScriptTag({ content: js });
  await page.locator('[data-ti-root]').first().waitFor();
}
