import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { fonts } from './src/config/fonts.ts';
import { brandAssets } from './src/integrations/brand-assets.ts';
import { docsSync } from './src/integrations/docs-sync.ts';
import { headTags } from './src/config/head.ts';
import { sidebar } from './src/config/sidebar.ts';
import { SITE } from './src/config/site.ts';

// GitHub Pages serves the project site under /birka/.
export default defineConfig({
  site: SITE.origin,
  base: SITE.base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  fonts,
  integrations: [
    brandAssets(),
    docsSync(),
    starlight({
      title: SITE.name,
      description: SITE.description,
      favicon: '/favicon.svg',
      disable404Route: true,
      head: headTags,
      sidebar,
      social: [{ icon: 'github', label: 'GitHub', href: SITE.repoUrl }],
      customCss: [
        'birka/styles.css',
        './src/styles/tokens.css',
        './src/styles/palette.css',
        './src/styles/starlight.css',
        './src/styles/prose.css',
        './src/styles/kbd.css',
        './src/styles/ui.css',
        './src/styles/birka-theme.css',
      ],
      components: {
        Head: './src/components/Head.astro',
        Header: './src/components/Header.astro',
        ThemeSelect: './src/components/ThemeToggle.astro',
        SiteTitle: './src/components/SiteTitle.astro',
        Footer: './src/components/Footer.astro',
        Sidebar: './src/components/Sidebar.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
      },
      expressiveCode: {
        themes: ['github-dark-default', 'github-light-default'],
        useStarlightUiThemeColors: false,
        // Shell snippets are one line: no empty terminal title bar above them.
        defaultProps: { overridesByLang: { 'sh,bash,shell,console': { frame: 'none' } } },
        styleOverrides: {
          borderRadius: '12px',
          borderWidth: '1px',
          borderColor: 'var(--border-subtle)',
          codeFontFamily: 'var(--font-mono)',
          codeFontSize: '0.8125rem',
          codeLineHeight: '1.6',
          codePaddingBlock: '1rem',
          codePaddingInline: '1.125rem',
          codeBackground: 'var(--code-bg)',
          uiFontFamily: 'var(--font-sans)',
          frames: {
            shadowColor: 'transparent',
            frameBoxShadowCssValue: 'none',
            editorActiveTabIndicatorTopColor: 'transparent',
            editorActiveTabIndicatorBottomColor: 'var(--accent-solid)',
            editorTabBarBackground: 'var(--code-bg)',
            editorTabBarBorderBottomColor: 'var(--border-subtle)',
            editorActiveTabBackground: 'transparent',
            terminalBackground: 'var(--code-bg)',
            terminalTitlebarBackground: 'var(--code-bg)',
            terminalTitlebarBorderBottomColor: 'var(--border-subtle)',
            terminalTitlebarDotsOpacity: '0',
          },
        },
      },
      editLink: { baseUrl: `${SITE.repoBlobUrl}/docs/` },
      lastUpdated: false,
      pagination: true,
      credits: false,
    }),
    react(),
  ],
});
