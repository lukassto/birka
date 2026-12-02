// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  codeSpans,
  files,
  interfaceMembers,
  literalUnion,
  matches,
  mentioned,
  read,
  rootFiles,
  tableNames,
  unionTags,
  unique,
} from './scan';

// The public API and its reference pages must not drift apart. Each check names what is
// missing, in both directions: code without documentation, and documentation without code.

const api = read('docs/reference/api.md');
const styling = read('docs/reference/styling.md');
const messagesPage = read('docs/reference/messages.md');
const css = read('src/ui/styles.css');
const pkg = JSON.parse(read('package.json')) as { exports: Record<string, unknown> };

const hookOptions = interfaceMembers('src/react/types.ts', 'TagsInputOptions');
const componentProps = interfaceMembers('src/ui/TagsInput.tsx', 'TagsInputProps');
const props = unique([...hookOptions, ...componentProps]);
const handle = interfaceMembers('src/react/types.ts', 'TagsInputHandle');
const messageKeys = unique([
  ...interfaceMembers('src/core/messages.ts', 'BaseMessages'),
  ...interfaceMembers('src/core/messages.ts', 'FeatureMessages'),
]);
const actions = unionTags('src/core/state.ts', 'Action');
const inApi = mentioned(api);
const missing = (names: readonly string[], known: Set<string>): string[] =>
  names.filter((name) => !known.has(name));

describe('docs/reference/api.md lists the public API', () => {
  it('every option of useTagsInput and every prop of TagsInput', () => {
    expect(props.length).toBeGreaterThan(80);
    expect(missing(props, inApi)).toEqual([]);
  });

  it('every callback, in the callbacks table', () => {
    const callbacks = props.filter((name) => /^on[A-Z]/.test(name));
    expect(callbacks.length).toBeGreaterThan(10);
    expect(missing(callbacks, new Set(tableNames(api, 'Callback')))).toEqual([]);
  });

  it('every method of the imperative handle, in the methods table', () => {
    expect(missing(handle, new Set(tableNames(api, 'Method')))).toEqual([]);
  });

  it('the options of the features with own types', () => {
    const typed = [
      ...interfaceMembers('src/react/useVirtualList.ts', 'VirtualListOptions'),
      ...interfaceMembers('src/core/state-reducer.ts', 'StateChanges'),
      ...interfaceMembers('src/core/state-reducer.ts', 'StateOverrides'),
      ...interfaceMembers('src/react/types.ts', 'ReorderInfo'),
      ...interfaceMembers('src/react/types.ts', 'ValidationReport'),
      ...interfaceMembers('src/core/types.ts', 'Tag'),
      ...interfaceMembers('src/core/types.ts', 'Option'),
      ...interfaceMembers('src/core/types.ts', 'SuggestionGroup'),
      ...interfaceMembers('src/core/types.ts', 'ChangeDetail'),
    ];
    expect(missing(unique(typed), inApi)).toEqual([]);
  });

  it('every reducer action, and no action that is gone', () => {
    const documented = tableNames(api, 'Action');
    expect(missing(actions, new Set(documented))).toEqual([]);
    expect(missing(documented, new Set(actions))).toEqual([]);
  });

  it('every reason and source a callback can report', () => {
    const reasons = [
      ...literalUnion('src/core/types.ts', 'ChangeReason'),
      ...literalUnion('src/core/types.ts', 'RejectReason'),
      ...literalUnion('src/core/types.ts', 'AddSource'),
      ...literalUnion('src/core/types.ts', 'RemoveSource'),
      ...literalUnion('src/core/types.ts', 'InputChangeReason'),
      ...literalUnion('src/core/types.ts', 'OpenChangeReason'),
    ];
    expect(missing(unique(reasons), inApi)).toEqual([]);
  });

  it('every entry point of package.json', () => {
    const entries = Object.keys(pkg.exports)
      .filter((key) => key !== './package.json')
      .map((key) => (key === '.' ? 'birka' : `birka/${key.slice(2)}`));
    expect(entries.length).toBeGreaterThan(10);
    expect(missing(entries, new Set(codeSpans(api)))).toEqual([]);
  });

  it('every getter and value the hook returns', () => {
    // The keys of the object that `createGetters` returns.
    const getters = matches(read('src/react/getters.ts'), /^\s+(get[A-Z]\w*Props):/gm);
    expect(getters.length).toBeGreaterThan(10);
    expect(missing(getters, inApi)).toEqual([]);
  });
});

describe('docs/reference/api.md names nothing that is gone', () => {
  it('props in the prop tables', () => {
    expect(missing(tableNames(api, 'Prop'), new Set(props))).toEqual([]);
  });

  it('callbacks and handle methods', () => {
    expect(missing(tableNames(api, 'Callback'), new Set(props))).toEqual([]);
    expect(missing(tableNames(api, 'Method'), new Set(handle))).toEqual([]);
  });

  it('getters of the hook', () => {
    const exported = new Set(
      files('src/react', ['.ts']).flatMap((file) => matches(read(file), /\b(get[A-Z]\w*Props)\b/g)),
    );
    expect(missing(matches(api, /\b(get[A-Z]\w*Props)\b/g), exported)).toEqual([]);
  });
});

describe('entry points named in the docs exist', () => {
  const entries = new Set(
    Object.keys(pkg.exports).map((key) => (key === '.' ? 'birka' : `birka/${key.slice(2)}`)),
  );
  const pages = [...files('docs', ['.md']), 'README.md', 'llms.txt', 'AGENTS.md'].filter(
    (file) => !file.startsWith('docs/adr/'),
  );

  it.each(pages)('%s', (page) => {
    const named = matches(read(page), /["'`](birka\/[a-z][a-z/.-]*)["'`]/g);
    expect(missing(named, entries)).toEqual([]);
  });
});

describe('docs/reference/styling.md lists the styling surface', () => {
  const sources = files('src', ['.ts', '.tsx', '.css']).map(read).join('\n');
  const tokens = matches(css, /(--ti-[a-z0-9-]+)/g);
  const attributes = matches(css, /\[(data-[a-z-]+)/g);
  const documented = new Set(codeSpans(styling).flatMap((span) => span.match(/--ti-[a-z0-9-]+|data-[a-z-]+/g) ?? []));

  it('every --ti-* variable of the stylesheet', () => {
    expect(tokens.length).toBeGreaterThan(40);
    expect(missing(tokens, documented)).toEqual([]);
  });

  it('every data-* attribute of the stylesheet', () => {
    expect(attributes.length).toBeGreaterThan(30);
    expect(missing(attributes, documented)).toEqual([]);
  });

  it('no variable and no attribute that the sources do not have', () => {
    const gone = [...documented].filter((name) => !sources.includes(name));
    expect(gone).toEqual([]);
  });

  it('the published stylesheet has the same variables and attributes as the source', () => {
    // dist/ exists after a build. The published file is the source without comments.
    let dist: string;
    try {
      dist = read('dist/styles.css');
    } catch {
      return;
    }
    const lean = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(matches(dist, /(--ti-[a-z0-9-]+)/g)).toEqual(matches(lean, /(--ti-[a-z0-9-]+)/g));
    expect(matches(dist, /\[(data-[a-z-]+)/g)).toEqual(matches(lean, /\[(data-[a-z-]+)/g));
  });
});

describe('docs/reference/messages.md lists the message catalog', () => {
  const documented = tableNames(messagesPage, 'Key');

  it('every key of the catalog', () => {
    expect(messageKeys.length).toBeGreaterThan(40);
    expect(missing(messageKeys, new Set(documented))).toEqual([]);
  });

  it('no key that is gone', () => {
    expect(missing(documented, new Set(messageKeys))).toEqual([]);
  });

  it('every plural message is named as plural', () => {
    const source = read('src/core/messages.ts');
    const plural = matches(source, /^\s+(\w+): PluralMessage;/gm);
    const sentence = /Plural messages \(([^)]*)\)/.exec(messagesPage)?.[1] ?? '';
    expect(missing(plural, new Set(codeSpans(sentence)))).toEqual([]);
  });
});

describe('indexes and numbers that go stale', () => {
  const index = read('docs/README.md');
  const pages = files('docs', ['.md']).filter((file) => file !== 'docs/README.md');

  it('docs/README.md links every page of docs/', () => {
    const linked = new Set(matches(index, /\]\(([^)#]+\.md)\)/g).map((link) => `docs/${link}`));
    expect(missing(pages, linked)).toEqual([]);
  });

  it('docs/README.md and llms.txt link no page that is gone', () => {
    const all = new Set([...pages, ...rootFiles(['.md'])]);
    const fromIndex = matches(index, /\]\(([^)#:]+\.md)\)/g).map((link) => `docs/${link}`);
    const fromLlms = matches(read('llms.txt'), /\]\(([^)#:]+\.md)\)/g);
    expect(missing([...fromIndex, ...fromLlms], all)).toEqual([]);
  });

  it('the website publishes every user guide', () => {
    const published = read('demo/src/config/docs-map.ts');
    const maintainer = ['release.md', 'repository-settings.md', 'regenerate-demo.md'];
    const guides = pages.filter(
      (file) => file.startsWith('docs/how-to/') && !maintainer.some((name) => file.endsWith(name)),
    );
    expect(guides.filter((file) => !published.includes(`'${file}'`))).toEqual([]);
  });

  it('the size budgets in the comparison are the ones of .size-limit.json', () => {
    const limits = JSON.parse(read('.size-limit.json')) as { path: string; limit: string }[];
    const comparison = read('docs/explanation/comparison.md');
    const rows = limits.map(({ path, limit }) => {
      const entry = path === 'dist/index.js' ? 'birka' : `birka/${path.slice(5, -3)}`;
      return { entry, limit, row: comparison.split('\n').find((line) => line.startsWith(`| \`${entry}\``)) };
    });
    expect(rows.filter(({ row, limit }) => !row?.trimEnd().endsWith(`| ${limit} |`))).toEqual([]);
  });
});
