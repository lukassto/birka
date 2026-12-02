import type { AstroIntegration } from 'astro';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BRAND_DIR, BRAND_FILES, MANIFEST_FILE } from '../config/brand.ts';
import { SITE } from '../config/site.ts';

/** Copies the icons and the social card from assets/logo/ into public/ and writes the web manifest. */
export function brandAssets(): AstroIntegration {
  return {
    name: 'birka-brand-assets',
    hooks: {
      'astro:config:setup': ({ logger }) => {
        const siteDir = process.cwd();
        const source = resolve(siteDir, '..', BRAND_DIR);
        const target = join(siteDir, 'public');
        mkdirSync(target, { recursive: true });
        for (const file of BRAND_FILES) copyFileSync(join(source, file), join(target, file));
        const icon = (file: string, size: number, purpose: string) => ({
          src: `${SITE.base}/${file}`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose,
        });
        const manifest = {
          name: SITE.name,
          short_name: SITE.name,
          description: SITE.description,
          start_url: `${SITE.base}/`,
          scope: `${SITE.base}/`,
          display: 'browser',
          background_color: '#0e0e11',
          theme_color: '#0e0e11',
          icons: [icon('icon-192.png', 192, 'any'), icon('icon-512.png', 512, 'any'), icon('maskable-512.png', 512, 'maskable')],
        };
        writeFileSync(join(target, MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`);
        logger.info(`${BRAND_FILES.length} brand files copied from ${BRAND_DIR}/`);
      },
    },
  };
}
