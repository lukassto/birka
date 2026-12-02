import type { FoldOptions } from './normalize';
import { normalizeKey } from './normalize';
import type { Tag, TagLike, ValueType } from './types';

export type KeyFn = (tag: Tag) => string;

/** Default transform: trim and collapse inner whitespace. */
export function defaultTransform(raw: string): string {
  return raw.trim().replace(/\s+/gu, ' ');
}

/**
 * The key that makes two tags the same tag. The default folds the value, and remembers the
 * result per tag object, so a list of many thousand suggestions is folded once and not on every
 * keystroke. Tags are treated as immutable: a changed tag is a new object.
 */
export function createKeyFn(opts: FoldOptions, custom?: KeyFn): KeyFn {
  if (custom) return custom;
  const keys = new WeakMap<Tag, string>();
  return (tag) => {
    let key = keys.get(tag);
    if (key === undefined) {
      key = normalizeKey(tag.value ?? tag.label, opts);
      keys.set(tag, key);
    }
    return key;
  };
}

/** Returns base when unused, otherwise base~2, base~3 and so on. */
export function uniqueId(base: string, used: ReadonlySet<string>): string {
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}~${String(n)}`)) n += 1;
  return `${base}~${String(n)}`;
}

/** Converts a string or tag into a tag. Ids are derived from the label, never from an index. */
export function toTag(input: TagLike, used: ReadonlySet<string> = new Set()): Tag {
  const base = typeof input === 'string' ? { id: '', label: input } : input;
  const id = base.id === '' ? uniqueId(base.label, used) : base.id;
  return { ...base, id };
}

/** Converts a list, making ids unique inside the list. */
export function toTags(inputs: readonly TagLike[]): Tag[] {
  const used = new Set<string>();
  return inputs.map((input) => {
    const tag = toTag(input, used);
    used.add(tag.id);
    return tag;
  });
}

/** The same tag objects in the same order: nothing a host could see has changed. */
export function sameTags(a: readonly Tag[], b: readonly Tag[]): boolean {
  return a.length === b.length && a.every((tag, i) => tag === b[i]);
}

export function tagValue(tag: Tag): string {
  return tag.value ?? tag.label;
}

/** Decides whether the consumer works with strings or tag objects. */
export function detectValueType(
  ...samples: (readonly TagLike[] | undefined)[]
): ValueType | undefined {
  for (const list of samples) {
    const first = list?.[0];
    if (first !== undefined) return typeof first === 'string' ? 'string' : 'tag';
  }
  return undefined;
}

/** Converts tags to what the consumer expects. */
export function toOutput(tags: readonly Tag[], type: ValueType): (string | Tag)[] {
  return type === 'string' ? tags.map((t) => tagValue(t)) : [...tags];
}

/** Grapheme-aware length (falls back to code points without Intl.Segmenter). */
export function graphemeLength(text: string): number {
  if (typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
  }
  return Array.from(text).length;
}
