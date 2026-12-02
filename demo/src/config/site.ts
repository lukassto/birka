/** Site-wide constants. One place for the name, the URLs and the base path. */
export const SITE = {
  name: 'birka',
  title: 'birka',
  tagline: 'The tags input React forms were missing.',
  description:
    'A tags input with autocomplete for React. Built on the WAI-ARIA combobox pattern, with paste splitting, async suggestions and native form values.',
  origin: 'https://lukassto.github.io',
  base: '/birka',
  repoUrl: 'https://github.com/lukassto/birka',
  npmUrl: 'https://www.npmjs.com/package/birka',
  docsSourceUrl: 'https://github.com/lukassto/birka/blob/main/docs',
  repoBlobUrl: 'https://github.com/lukassto/birka/blob/main',
  license: 'Apache-2.0',
} as const;

/** Absolute path inside the site, with the base path. `path` starts with a slash. */
export const href = (path: string): string => `${SITE.base}${path}`;

export interface NavLink {
  label: string;
  path: string;
  /** Path prefixes that mark the link as current. */
  match: readonly string[];
  /** Prefixes that belong to another link although they start like this one. */
  except?: readonly string[];
}

const API_PATH = '/docs/reference/api/';

/** Primary navigation. Four destinations, everything else lives in the docs sidebar. */
export const NAV: readonly NavLink[] = [
  { label: 'Docs', path: '/docs/', match: ['/docs/'], except: [API_PATH] },
  { label: 'API', path: API_PATH, match: [API_PATH] },
  { label: 'Playground', path: '/playground/', match: ['/playground/'] },
  { label: 'Changelog', path: '/changelog/', match: ['/changelog/'] },
];

/** Whether `pathname` (with the base path) belongs to the link. */
export function isCurrent(link: NavLink, pathname: string): boolean {
  const within = (prefixes: readonly string[]): boolean => prefixes.some((prefix) => pathname.startsWith(href(prefix)));
  return within(link.match) && !within(link.except ?? []);
}
