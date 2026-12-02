/**
 * The single swap point for the logo. Everything the site shows of the brand is read from
 * `assets/logo/` in the repository root: the lockup in the header (src/brand/Wordmark.astro) and
 * the files below, which src/integrations/brand-assets.ts copies into the site root at build time.
 */
export const BRAND_DIR = 'assets/logo';

export const LOCKUP = {
  /** Drawn in currentColor with tonal steps, so it follows the text colour of either theme. */
  file: 'logo-currentcolor.svg',
  /** viewBox of the lockup. The wordmark's baseline sits at `baseline` units from the top. */
  width: 2580,
  height: 885,
  baseline: 880,
} as const;

/** Files served from the site root, under these names. */
export const BRAND_FILES = [
  'favicon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'maskable-512.png',
  'social-preview.png',
] as const;

export const SOCIAL_CARD = { file: 'social-preview.png', width: 1280, height: 640 } as const;

export const MANIFEST_FILE = 'site.webmanifest';
