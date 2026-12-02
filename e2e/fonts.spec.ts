import { expect, test } from '@playwright/test';
import { PAGES } from './helpers';

// The site ships its fonts: nothing a machine has installed takes part in the text.

/** Text above the fold of the home page, in both families. */
const SAMPLES = ['#hero-title', '.hero-lead', '.header nav a', '.facts dt', '.facts dd'];

test('fonts are self-hosted, preloaded and actually used', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fontRequests.push(request.url());
  });
  await page.goto(PAGES.home, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const origin = new URL(page.url()).origin;
  expect(fontRequests.length).toBeGreaterThan(0);
  expect(fontRequests.filter((url) => !url.startsWith(origin))).toEqual([]);
  const preloads = await page.locator('link[rel="preload"][as="font"]').evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(preloads).toHaveLength(2);
  // A preload that no face uses would be a wasted download.
  for (const url of preloads) expect(fontRequests).toContain(url);
  const used = await page.evaluate(() => ({
    sans: document.fonts.check('16px "Geist"'),
    mono: document.fonts.check('13px "Geist Mono"'),
    body: getComputedStyle(document.body).fontFamily,
  }));
  expect(used.sans).toBe(true);
  expect(used.mono).toBe(true);
  expect(used.body).toContain('Geist');
});

test('no face falls back to an installed font, and text waits for its font', async ({ page }) => {
  await page.goto(PAGES.home, { waitUntil: 'networkidle' });
  const faces = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
      .map((rule) => ({ src: rule.style.getPropertyValue('src'), display: rule.style.getPropertyValue('font-display') })),
  );
  expect(faces.length).toBeGreaterThan(0);
  for (const face of faces) {
    expect(face.src).not.toContain('local(');
    expect(face.display).toBe('block');
  }
});

test('the text above the fold is drawn with the shipped fonts only (Chromium)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the fonts a node is drawn with are a DevTools protocol query');
  await page.goto(PAGES.home, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const client = await page.context().newCDPSession(page);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument');
  for (const selector of SAMPLES) {
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
    expect(fonts.length, selector).toBeGreaterThan(0);
    expect(fonts.filter((font) => !font.isCustomFont).map((font) => font.familyName), selector).toEqual([]);
  }
});
