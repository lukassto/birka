# 0010: Astro Starlight for the website, docs/ stays the source

Status: accepted, 2026-12-02.

## Context

The site was one long demo page. The 36 Markdown files in `docs/` were only readable on GitHub, with no navigation and no search. The site has to be a landing page, documentation, a playground and a changelog, static on GitHub Pages under `/birka/`, and it has to run the real component from the packed tarball.

Options checked on 2026-12-02 with `npm view`:

| Option | Version | Assessment |
|---|---|---|
| Astro Starlight | astro 7.4.13, @astrojs/starlight 0.43.2, @astrojs/react 7.1.9 | Static HTML by default, React components as islands that hydrate on their own, Pagefind search, sitemap, sidebar, page outline, built-in font pipeline with preload and metric-matched fallbacks. Every part of the frame can be replaced by a component. |
| Fumadocs | fumadocs-ui 16.19.8 on Next.js 16.4.6 | React throughout and a good default look. It ships the Next.js runtime to every page and needs the static export mode with a base path. More moving parts than a library site needs. |
| Docusaurus | 3.10.2 | Mature, with versioning. A full React single page app per page and a recognisable theme that is costly to restyle. |
| VitePress | 1.6.4 | Fast and clean, but Vue. The live examples would need a second framework on the page. |
| Nextra | 4.6.1, last published 2025-12 | Same Next.js cost as Fumadocs with less activity. |

## Decision

The site in `demo/` is built with Astro Starlight. The landing page, the playground, the recipes page and the 404 page are Astro pages inside the Starlight frame. Live examples are React islands that import `birka` from the packed tarball, so the site and the end-to-end suite exercise what users install.

`docs/` stays the single source of truth for the documentation. `demo/scripts/sync-docs.ts` copies the published pages into the generated content collection `demo/src/content/docs` (git-ignored) at every build and on every change in dev. It takes the title from the level 1 heading, writes the front matter, rewrites relative links to site routes (links to pages that are not published go to GitHub) and renders shortcut notation as platform-aware keycaps. `demo/src/config/docs-map.ts` lists which files are published and where.

A content loader that reads `../docs` directly was rejected: Starlight needs a `title` in the front matter, and front matter in the repository files would show as a table on GitHub. The relative links between the files would also have to be rewritten at render time.

URL structure: `/` landing page, `/docs/` overview, `/docs/getting-started/`, `/docs/guides/*`, `/docs/reference/*`, `/docs/concepts/*`, `/docs/recipes/`, `/docs/faq/`, `/docs/troubleshooting/`, `/docs/glossary/`, `/playground/`, `/changelog/`.

## Consequences

- The files in `docs/` keep rendering on GitHub unchanged, and their relative links keep working there.
- Maintainer pages, the decision records and the comparison stay on GitHub only. The site publishes user documentation and states only what is verified. Sections left out of a published page are listed per page in `docs-map.ts`.
- A new page in `docs/` appears on the site after one line in `docs-map.ts`.
- Astro and Starlight are build-time dependencies of the site only. The library keeps zero runtime dependencies.
- The directory and package keep their names (`demo/`, `birka-demo`), so the root scripts, the workflows and the Playwright configuration did not have to change.
