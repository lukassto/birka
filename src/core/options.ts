import * as DEFAULTS from './defaults';
import type { Arrange, GroupingOptions } from './groups';
import type { Strategy } from './match';
import { matchOption } from './match';
import type { FoldOptions } from './normalize';
import { normalizeKey } from './normalize';
import type { FoldCache, ScanNotes } from './rank';
import { rankTags } from './rank';
import { emptyQueryOptions } from './recent';
import type { KeyFn } from './tags';
import { toTag } from './tags';
import type { Option, Tag } from './types';

export type EmptyQueryBehavior = 'show-all' | 'show-none';
export type ShowCreateOption = 'auto' | 'always' | 'never';

export interface OptionsConfig extends FoldOptions, GroupingOptions {
  strategy?: Strategy | undefined;
  maxSuggestions: number;
  getKey: KeyFn;
  allowCreate: boolean;
  showCreateOption: ShowCreateOption;
  hideSelected: boolean;
  allowDuplicates: boolean;
  emptyQuery: EmptyQueryBehavior;
  /** Run local matching on the candidates (false for async results, which are trusted). */
  filter: boolean;
  fuzzyMaxCandidates?: number;
  cache?: FoldCache;
  /** Recent tags listed for an empty query. */
  maxRecent?: number | undefined;
  /** Groups the options under headings (`arrangeGroups`). Without it the list is flat. */
  arrange?: Arrange | undefined;
}

export interface OptionsInput {
  candidates: readonly Tag[];
  selected: readonly Tag[];
  query: string;
  /** Listed first for an empty query, even when the source shows nothing then. */
  recent?: readonly Tag[] | undefined;
}

function toOption(tag: Tag, match: Option['match'], selected: boolean): Option {
  return { key: `s:${tag.id}`, kind: 'suggestion', tag, match, selected };
}

/** Builds the suggestion list: filter, rank, drop selected, arrange, limit, append the create option. */
export function buildOptions(input: OptionsInput, cfg: OptionsConfig): Option[] {
  const query = input.query.trim();
  const selectedKeys = new Set(input.selected.map((t) => cfg.getKey(t)));
  const isSelected = (tag: Tag): boolean => selectedKeys.has(cfg.getKey(tag));
  const hide = cfg.hideSelected && !cfg.allowDuplicates;
  let found: Option[];
  const notes: ScanNotes = {};
  if (query === '') {
    found = emptyQueryOptions(input.candidates, input.recent ?? [], {
      maxRecent: Math.min(cfg.maxRecent ?? DEFAULTS.maxRecent, cfg.maxSuggestions),
      showAll: cfg.emptyQuery !== 'show-none',
      hideSelected: hide,
      getKey: cfg.getKey,
      isSelected,
    });
  } else if (cfg.filter) {
    const marks = selectedKeys.size > 0;
    found = rankTags(
      input.candidates,
      query,
      { ...cfg, maxCandidates: cfg.fuzzyMaxCandidates ?? DEFAULTS.fuzzyMaxCandidates },
      cfg.cache,
      notes,
    ).map((r) => toOption(r.tag, r.match, marks && isSelected(r.tag)));
  } else {
    found = input.candidates.map((t) =>
      toOption(t, matchOption(query, t.label, { ...cfg, strategy: 'contains' }), isSelected(t)),
    );
  }
  // Recent entries stay on top and outside the groups.
  // Only an empty query lists recent tags, and only a non-empty selection can hide an option:
  // a typed query over a long list skips these passes over every option.
  const lead = query === '' ? found.filter((o) => o.recent === true) : [];
  const rest = lead.length === 0 ? found : found.filter((o) => o.recent !== true);
  const shown = hide && selectedKeys.size > 0 ? rest.filter((o) => !o.selected) : rest;
  const room = cfg.maxSuggestions - lead.length;
  const grouped = cfg.arrange
    ? cfg.arrange(shown, input.candidates, cfg, room)
    : shown.slice(0, Math.max(0, room));
  const visible = lead.length === 0 ? grouped : [...lead, ...grouped];
  if (!cfg.allowCreate || cfg.showCreateOption === 'never' || query === '') return visible;
  // The create row is left out when the text is a listed label or an already selected tag.
  // The scan of a long list answers the first check. Otherwise the labels are folded here.
  const hidden = (): boolean => {
    const listed = (): boolean => {
      const text = normalizeKey(query, cfg);
      const label = (tag: Tag): string =>
        cfg.cache ? cfg.cache.label(tag).text.trim() : normalizeKey(tag.label, cfg);
      return found.some((o) => label(o.tag) === text);
    };
    return (notes.exact ?? listed()) || selectedKeys.has(cfg.getKey(toTag(query)));
  };
  const wantsCreate = cfg.showCreateOption === 'always' || !hidden();
  if (!wantsCreate) return visible;
  const tag = { ...toTag(query), created: true };
  return [...visible, { key: 'create', kind: 'create', tag, match: null, selected: false }];
}
