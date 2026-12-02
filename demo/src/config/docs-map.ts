/**
 * Which files of the repository's docs/ folder are published on the site, and where.
 * docs/ stays the single source of truth: scripts/sync-docs.ts copies these files into the
 * generated content collection and rewrites their links. See docs/adr/0009.
 */
export interface DocPage {
  /** Path relative to the repository root. */
  source: string;
  /** Site slug below the base path, without slashes at the ends. */
  slug: string;
  group: DocGroup;
  /** Render key names in the first table column as keycaps. */
  keyTables?: boolean;
  /**
   * Headings whose whole section is left out of the site. The site states only what is verified,
   * while the repository file keeps its full text.
   */
  omitSections?: readonly string[];
}

export type DocGroup = 'Start' | 'Guides' | 'Reference' | 'Concepts' | 'Help' | 'Project';

export const DOC_GROUPS: readonly DocGroup[] = ['Start', 'Guides', 'Reference', 'Concepts', 'Help'];

export const DOC_PAGES: readonly DocPage[] = [
  { source: 'docs/tutorials/getting-started.md', slug: 'docs/getting-started', group: 'Start' },
  { source: 'docs/how-to/forms.md', slug: 'docs/guides/forms', group: 'Guides' },
  { source: 'docs/how-to/async-suggestions.md', slug: 'docs/guides/async-suggestions', group: 'Guides' },
  { source: 'docs/how-to/grouped-and-rich-suggestions.md', slug: 'docs/guides/grouped-and-rich-suggestions', group: 'Guides' },
  { source: 'docs/how-to/recent-tags.md', slug: 'docs/guides/recent-tags', group: 'Guides' },
  { source: 'docs/how-to/long-lists.md', slug: 'docs/guides/long-lists', group: 'Guides' },
  { source: 'docs/how-to/popup-portal.md', slug: 'docs/guides/popup-portal', group: 'Guides' },
  { source: 'docs/how-to/paste-and-delimiters.md', slug: 'docs/guides/paste-and-delimiters', group: 'Guides' },
  { source: 'docs/how-to/validation-and-limits.md', slug: 'docs/guides/validation-and-limits', group: 'Guides' },
  { source: 'docs/how-to/reorder-and-undo.md', slug: 'docs/guides/reorder-and-undo', group: 'Guides' },
  { source: 'docs/how-to/state-reducer.md', slug: 'docs/guides/state-reducer', group: 'Guides' },
  { source: 'docs/how-to/styling-and-theming.md', slug: 'docs/guides/styling-and-theming', group: 'Guides' },
  { source: 'docs/how-to/localization.md', slug: 'docs/guides/localization', group: 'Guides' },
  { source: 'docs/how-to/nextjs-and-ssr.md', slug: 'docs/guides/nextjs-and-ssr', group: 'Guides' },
  { source: 'docs/how-to/migrate-from-2021.md', slug: 'docs/guides/migrate-from-2021', group: 'Guides' },
  { source: 'docs/reference/api.md', slug: 'docs/reference/api', group: 'Reference' },
  { source: 'docs/reference/keyboard.md', slug: 'docs/reference/keyboard', group: 'Reference', keyTables: true },
  { source: 'docs/reference/accessibility.md', slug: 'docs/reference/accessibility', group: 'Reference' },
  { source: 'docs/reference/styling.md', slug: 'docs/reference/styling', group: 'Reference' },
  { source: 'docs/reference/messages.md', slug: 'docs/reference/messages', group: 'Reference' },
  { source: 'docs/reference/compatibility.md', slug: 'docs/reference/compatibility', group: 'Reference' },
  { source: 'docs/explanation/how-it-works.md', slug: 'docs/concepts/how-it-works', group: 'Concepts' },
  { source: 'docs/explanation/supply-chain.md', slug: 'docs/concepts/supply-chain', group: 'Concepts' },
  {
    source: 'docs/faq.md',
    slug: 'docs/faq',
    group: 'Help',
    omitSections: ['How big is it?'],
  },
  { source: 'docs/troubleshooting.md', slug: 'docs/troubleshooting', group: 'Help' },
  { source: 'docs/glossary.md', slug: 'docs/glossary', group: 'Help' },
  { source: 'CHANGELOG.md', slug: 'changelog', group: 'Project' },
];

/** Custom pages that sit in the docs sidebar next to the synced ones. */
export const EXTRA_SIDEBAR: Readonly<Partial<Record<DocGroup, readonly { label: string; slug: string }[]>>> = {
  Start: [{ label: 'Recipes', slug: 'docs/recipes' }],
};
