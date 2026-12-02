import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DOC_GROUPS, DOC_PAGES, EXTRA_SIDEBAR, type DocGroup } from './docs-map.ts';

// Astro runs with the site folder as working directory, in dev and in the bundled build alike.
const ROOT = resolve(process.cwd(), '..');

/** The sidebar label is the page's own level 1 heading, so docs/ stays the only place for it. */
function titleOf(source: string): string {
  const text = readFileSync(resolve(ROOT, source), 'utf8');
  return /^# (.+)$/m.exec(text)?.[1]?.trim() ?? source;
}

interface SidebarLink {
  label: string;
  link: string;
}

function items(group: DocGroup): SidebarLink[] {
  const synced = DOC_PAGES.filter((page) => page.group === group).map((page) => ({
    label: titleOf(page.source),
    link: `/${page.slug}/`,
  }));
  const extra = (EXTRA_SIDEBAR[group] ?? []).map((page) => ({ label: page.label, link: `/${page.slug}/` }));
  return [...synced, ...extra];
}

export const sidebar = [
  { label: 'Overview', link: '/docs/' },
  ...DOC_GROUPS.map((group) => ({ label: group, items: items(group) })),
];
