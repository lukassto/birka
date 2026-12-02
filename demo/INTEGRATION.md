# Website, e2e and README recording

## What lives where

| Path | Content |
|---|---|
| `demo/` | The website: Astro 7 with Starlight, React 19 islands, base path `/birka/`, static output. Decision record: `docs/adr/0010-starlight-for-the-website.md` |
| `demo/src/pages/` | Landing page, playground, docs overview, recipes, 404 |
| `demo/src/content/docs/` | Generated from `../docs` at build time, git-ignored. Never edit it |
| `demo/src/config/` | `site.ts` (name, URLs, navigation), `docs-map.ts` (which docs are published and where), `sidebar.ts`, `fonts.ts`, `head.ts` |
| `demo/src/components/` | Frame overrides (header, footer, sidebar, theme toggle) and the landing page sections |
| `demo/src/islands/` | React components that hydrate in the browser: hero field, playground, recipes |
| `demo/src/styles/` | `palette.css` (every colour), `tokens.css` (type, space, shape), `starlight.css`, `prose.css`, `kbd.css`, `ui.css`, `birka-theme.css` |
| `demo/src/config/brand.ts`, `demo/src/brand/Wordmark.astro` | The logo: read from `assets/logo/`, one place to swap |
| `demo/src/lib/keys.ts` | Key names per platform, used by the Astro and React keycap components and by the docs sync |
| `demo/scripts/install-packed.mjs` | `pnpm pack` of the library, unpacked into `demo/node_modules/birka` |
| `demo/scripts/sync-docs.ts` | Copies the published pages of `docs/` into the content collection |
| `demo/scripts/measure-size.mjs` | Writes `src/data/measured.json` from size-limit and the gzipped stylesheet |
| `e2e/`, `playwright.config.ts` | Playwright suite, see `e2e/COVERAGE.md` |
| `scripts/record-demo.ts`, `scripts/assemble_demo.py` | README animation, recorded on the hero card of the landing page |
| `.github/workflows/pages.yml` | Pages deployment |

The site imports `birka` from the packed tarball, never from `src/`. `pnpm demo:build` therefore runs the library build (via `prepack`) first.

## Run it

```sh
pnpm demo:build                        # pack the library, sync docs, type-check, build to demo/dist
pnpm --filter birka-demo preview       # http://localhost:4173/birka/
pnpm demo:dev                          # dev server on the same port, docs/ is watched
```

Search (Pagefind) exists in the built site only, not in the dev server.

## Routes

`/` landing page, `/docs/` overview, `/docs/getting-started/`, `/docs/guides/*`, `/docs/reference/*`, `/docs/concepts/*`, `/docs/recipes/` (live), `/docs/faq/`, `/docs/troubleshooting/`, `/docs/glossary/`, `/playground/`, `/changelog/`, `404.html`, `sitemap-index.xml`.

## Publishing a docs page

Add one entry to `demo/src/config/docs-map.ts` with the source file, the slug and the sidebar group. The title and the sidebar label come from the file's level 1 heading. Relative links between published pages become site routes, links to anything else in the repository go to GitHub. `omitSections` leaves whole sections out of the site by heading text, and the sync warns when such a heading no longer exists.

## Shortcuts per platform

The docs keep neutral notation such as `Ctrl or Cmd+V`. The sync turns it into keycaps with both variants in the markup. An inline script in the head sets `data-platform` on `<html>` before the first paint (from `navigator.userAgentData.platform`, then `navigator.platform`, then the user agent) and CSS shows the matching variant. In pages and components use `<Shortcut keys={['Mod', 'V']} />` and `<Kbd name="Enter" />` from `src/components/` (Astro) or `src/islands/Shortcut.tsx` (React).

## Swapping the logo

The brand files live in `assets/logo/` in the repository root. `demo/src/config/brand.ts` is the single swap point: it names the lockup that `src/brand/Wordmark.astro` inlines into the header (`logo-currentcolor.svg`, drawn in `currentColor`, so it follows the text colour in light and dark) and the icons and social card that `src/integrations/brand-assets.ts` copies into the site root at build time, together with the generated `site.webmanifest`. Replace the files in `assets/logo/` and rebuild. If the lockup's proportions change, update `width`, `height` and `baseline` in `brand.ts`.

The accent and all other colours are in `demo/src/styles/palette.css`.

## E2E

```sh
pnpm demo:build
pnpm e2e                         # all three engines, one attempt
pnpm e2e --project=chromium      # one engine
E2E_PORT=4321 pnpm e2e           # against a preview that already runs on another port
```

`playwright.config.ts` starts the preview on port 4173 and reuses it locally. `retries` is 0. Component behaviour is tested on `/playground/` (`gotoDemo` in `e2e/helpers.ts`), forms on `/docs/recipes/`, the hero and the site itself on `/`. Layout shift is measured with the Layout Instability API in Chromium and must be exactly 0 on every page type.

## Recording the README animation

```sh
pnpm demo:build
pnpm demo:record --preview --out /tmp/birka-demo   # half size and lossy, for a first look
pnpm demo:record                                   # full quality, writes assets/demo-{light,dark}.{webp,png}
```

The script records the hero card of the landing page and serves `demo/dist` itself. The checks it runs and its options are in [Regenerate the demo recording](../docs/how-to/regenerate-demo.md).

## Sources checked (December 2026)

- Versions via `npm view`: astro 7.4.13, @astrojs/starlight 0.43.2, @astrojs/react 7.1.9, @astrojs/check 0.9.12, @fontsource-variable/geist 5.3.0, @fontsource-variable/geist-mono 5.3.0, sharp 0.35.6, react 19.3.1, react-hook-form 7.92.0.
- Action SHAs via `gh api` (latest release tag, annotated tags dereferenced): checkout v7.0.1, setup-node v7.2.0, pnpm/action-setup v6.1.1, upload-pages-artifact v5.0.0, deploy-pages v5.0.1.
- Fonts: Geist Sans and Geist Mono, SIL Open Font License 1.1, self-hosted from the Fontsource packages (`src/styles/fonts.css`). The licence texts are in `public/licenses` and are served with the site.

## Notes for the library

- The site themes the component through `--ti-*` variables only (`src/styles/birka-theme.css`). When the default stylesheet is restyled, that file can shrink.
- The hero shows a preview of the suggestion list until the field has focus, because the component has no prop to open the list without focus. The preview uses the library's own data attributes, and a test asserts that it lists exactly what the real list opens with.
