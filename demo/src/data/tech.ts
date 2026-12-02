import type { Tag } from 'birka';
import { LANGUAGES } from './suggestions.ts';

/** Group ids and headings of the grouped list, in display order. */
export const TECH_GROUPS = [
  { id: 'language', label: 'Languages' },
  { id: 'library', label: 'Frameworks and libraries' },
  { id: 'tool', label: 'Tools' },
  { id: 'data', label: 'Data stores' },
  { id: 'platform', label: 'Runtimes and platforms' },
] as const;

type GroupId = (typeof TECH_GROUPS)[number]['id'];

/** One line per kind: the description shown under the label, and the names that have it. */
const KINDS: readonly (readonly [GroupId, string, readonly string[]])[] = [
  ['language', 'Programming language', ['Rust', 'Ruby', 'TypeScript', 'JavaScript', 'Java', 'Julia', 'Swift', 'Python', 'Go', 'Kotlin', 'Elixir', 'Elm', 'C#', 'C++', 'Zig']],
  ['language', 'Style sheet language', ['CSS', 'SCSS']],
  ['language', 'Markup language', ['Markdown']],
  ['language', 'Query language', ['GraphQL']],
  ['language', 'Binary format for the web', ['WebAssembly']],
  ['library', 'UI library', ['React', 'Preact', 'Vue', 'Svelte', 'SolidJS', 'Angular', 'jQuery']],
  ['library', 'State management', ['Redux', 'Zustand', 'RxJS', 'Relay']],
  ['library', 'Web framework', ['Remix', 'Rails', 'Next.js', 'Nuxt', 'Django', 'Express', 'Astro']],
  ['library', 'CSS framework', ['Tailwind']],
  ['library', 'API layer', ['tRPC', 'gRPC']],
  ['library', 'Graphics', ['Three.js', 'WebGL']],
  ['library', 'Desktop apps', ['Tauri']],
  ['library', 'Numerics', ['NumPy']],
  ['library', 'Database toolkit', ['Prisma', 'Drizzle']],
  ['library', 'Schema validation', ['Zod']],
  ['tool', 'Bundler', ['Rollup', 'Vite', 'esbuild', 'Webpack']],
  ['tool', 'Test runner', ['Jest', 'Vitest', 'Playwright', 'Cypress', 'Mocha']],
  ['tool', 'Infrastructure', ['Terraform', 'Ansible', 'Docker', 'Kubernetes', 'Nginx']],
  ['tool', 'Monorepo and packages', ['Turborepo', 'pnpm']],
  ['tool', 'Version control and CI', ['Git', 'GitHub Actions']],
  ['tool', 'Editor', ['Vim']],
  ['tool', 'Linter', ['ESLint']],
  ['tool', 'Component workshop', ['Storybook']],
  ['data', 'Database', ['SQLite', 'PostgreSQL', 'MongoDB', 'MySQL']],
  ['data', 'In-memory store', ['Redis']],
  ['data', 'Event streaming', ['Kafka']],
  ['platform', 'JavaScript runtime', ['Node.js', 'Deno']],
  ['platform', 'Cloud platform', ['Vercel', 'AWS']],
];

const META = new Map(KINDS.flatMap(([group, description, names]) => names.map((name) => [name, { group, description }] as const)));

/** The demo vocabulary as tag objects: the same names, with a group and a description where one is known. */
export const TECH: readonly Tag[] = LANGUAGES.map((label) => ({ id: label, label, ...META.get(label) }));

/** The same tags with their group only, for the grouped list without descriptions. */
export const TECH_GROUPED: readonly Tag[] = LANGUAGES.map((label) => {
  const group = META.get(label)?.group;
  return group ? { id: label, label, group } : { id: label, label };
});

/** The tag object of a name in one of the lists, or the name itself when the list does not know it. */
export function techOf(list: readonly Tag[], label: string): Tag | string {
  return list.find((tag) => tag.label === label) ?? label;
}

const HUGE_COUNT = 50_000;

/** Fifty thousand options for the windowed list. Built once, on first use. */
let huge: readonly string[] | undefined;
export function hugeList(): readonly string[] {
  huge ??= Array.from({ length: HUGE_COUNT }, (_, i) => `Package ${String(i + 1).padStart(5, '0')}`);
  return huge;
}

/** What the `recent` control starts with, newest first. */
export const RECENT_SEED: readonly string[] = ['Vite', 'Rust', 'Svelte'];
