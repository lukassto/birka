// Copies the published pages of ../docs into the generated content collection. The repository
// files stay the single source: this adds the front matter Starlight needs, rewrites relative
// links to site routes and renders shortcut notation as keycaps. Output is git-ignored.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_PAGES, type DocPage } from '../src/config/docs-map.ts';
import { SITE } from '../src/config/site.ts';
import { markKeys } from '../src/lib/keys-markdown.ts';

const siteDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = resolve(siteDir, '..');
const outDir = join(siteDir, 'src', 'content', 'docs');
const DESCRIPTION_MAX = 180;

const bySource = new Map(DOC_PAGES.map((page) => [page.source, page]));

/** Splits "# Title" from the body. */
function splitTitle(markdown: string, source: string): { title: string; body: string } {
  const match = /^# (.+)\n/.exec(markdown);
  if (!match?.[1]) throw new Error(`${source}: first line must be a level 1 heading`);
  return { title: match[1].trim(), body: markdown.slice(match[0].length) };
}

const plain = (text: string): string =>
  text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function describe(body: string): string {
  const paragraph = body.split(/\n{2,}/).find((block) => /^[A-Za-z]/.test(block.trim())) ?? '';
  const text = plain(paragraph);
  if (text.length <= DESCRIPTION_MAX) return text;
  const cut = text.slice(0, DESCRIPTION_MAX);
  return `${cut.slice(0, cut.lastIndexOf(' '))}...`;
}

/** Drops whole sections by heading text, up to the next heading of the same or a higher level. */
function omitSections(body: string, headings: readonly string[], source: string): string {
  let result = body;
  for (const heading of headings) {
    const lines = result.split('\n');
    const start = lines.findIndex((line) => /^#{2,6} /.test(line) && line.replace(/^#+ /, '').trim() === heading);
    if (start === -1) {
      console.warn(`sync-docs: ${source} has no section "${heading}" to leave out`);
      continue;
    }
    const level = /^#+/.exec(lines[start] ?? '')?.[0].length ?? 2;
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i += 1) {
      const hashes = /^(#{1,6}) /.exec(lines[i] ?? '')?.[1];
      if (hashes && hashes.length <= level) {
        end = i;
        break;
      }
    }
    lines.splice(start, end - start);
    result = lines.join('\n');
  }
  return result;
}

/** Relative links to published pages become site routes, all other repository links go to GitHub. */
function rewriteLinks(body: string, page: DocPage): string {
  const fromDir = posix.dirname(page.source);
  return body.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => {
    if (/^(?:[a-z]+:|#|\/)/i.test(target)) return whole;
    const [path = '', hash = ''] = target.split('#');
    const resolved = posix.normalize(posix.join(fromDir, path));
    const anchor = hash ? `#${hash}` : '';
    const known = bySource.get(resolved);
    if (known) return `](${SITE.base}/${known.slug}/${anchor})`;
    return `](${SITE.repoBlobUrl}/${resolved}${anchor})`;
  });
}

const yaml = (value: string): string => JSON.stringify(value);

export function syncDocs(): number {
  rmSync(outDir, { recursive: true, force: true });
  for (const page of DOC_PAGES) {
    const raw = readFileSync(join(rootDir, page.source), 'utf8');
    const { title, body } = splitTitle(raw, page.source);
    const kept = omitSections(body, page.omitSections ?? [], page.source);
    const linked = rewriteLinks(kept, page);
    const keyed = markKeys(linked, { keyTables: page.keyTables ?? false });
    const frontmatter = [
      '---',
      `title: ${yaml(title)}`,
      `description: ${yaml(describe(kept))}`,
      `editUrl: ${yaml(`${SITE.repoBlobUrl}/${page.source}`)}`,
      '---',
      '',
    ].join('\n');
    const target = join(outDir, `${page.slug}.md`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `${frontmatter}${keyed.trimStart()}`);
  }
  return DOC_PAGES.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`sync-docs: ${syncDocs()} pages written to ${outDir}`);
}
