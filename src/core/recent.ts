import type { Option, Tag } from './types';

export interface RecentConfig {
  /** Most recent entries shown for an empty query. */
  maxRecent: number;
  /** The rest of the candidates follows the recent entries. */
  showAll: boolean;
  /** Selected entries are left out, so they do not use up the limit. */
  hideSelected: boolean;
  getKey: (tag: Tag) => string;
  isSelected: (tag: Tag) => boolean;
}

/**
 * Options for an empty query: recent tags first (deduplicated, limited), then every other
 * candidate when the source shows its list without a query.
 */
export function emptyQueryOptions(
  candidates: readonly Tag[],
  recent: readonly Tag[],
  cfg: RecentConfig,
): Option[] {
  const seen = new Set<string>();
  const first: Option[] = [];
  for (const tag of recent) {
    if (first.length >= cfg.maxRecent) break;
    const key = cfg.getKey(tag);
    const selected = cfg.isSelected(tag);
    if (seen.has(key) || (selected && cfg.hideSelected)) continue;
    seen.add(key);
    first.push({
      key: `r:${tag.id}`,
      kind: 'suggestion',
      tag,
      match: null,
      selected,
      recent: true,
    });
  }
  if (!cfg.showAll) return first;
  const rest = candidates
    .filter((tag) => !seen.has(cfg.getKey(tag)))
    .map<Option>((tag) => ({
      key: `s:${tag.id}`,
      kind: 'suggestion',
      tag,
      match: null,
      selected: cfg.isSelected(tag),
    }));
  return first.length === 0 ? rest : [...first, ...rest];
}
