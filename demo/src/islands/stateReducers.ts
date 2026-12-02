import type { StateReducer, Tag } from 'birka';
import type { ReducerChoice } from './types.ts';

// The three recipes of docs/how-to/state-reducer.md.

const key = (tag: Tag): string => tag.label.trim().toLowerCase();

const blockDuplicates: StateReducer = (state, _action, changes) => {
  const seen = new Set<string>();
  const tags: Tag[] = [];
  const twins: Tag[] = [];
  for (const tag of changes.tags) {
    (seen.has(key(tag)) ? twins : tags).push(tag);
    seen.add(key(tag));
  }
  if (twins.length === 0) return changes;
  return {
    ...changes,
    tags,
    draft: tags.length === state.tags.length ? state.draft : changes.draft,
    error: `${twins.map((tag) => tag.label).join(', ')}: already on the list, in any spelling.`,
  };
};

const upperCase: StateReducer = (_state, _action, changes) => ({
  ...changes,
  tags: changes.tags.map((tag) => {
    const label = tag.label.toUpperCase();
    return label === tag.label ? tag : { ...tag, label };
  }),
});

const keepOpen: StateReducer = (state, action, changes) =>
  action.type === 'SELECT_ACTIVE' || action.type === 'SELECT_OPTION'
    ? { ...changes, open: true, activeIndex: state.activeIndex }
    : changes;

export const STATE_REDUCERS: Readonly<Record<Exclude<ReducerChoice, 'none'>, { fn: StateReducer; name: string }>> = {
  'block-duplicates': { fn: blockDuplicates, name: 'blockDuplicates' },
  'upper-case': { fn: upperCase, name: 'upperCase' },
  'keep-open': { fn: keepOpen, name: 'keepOpen' },
};
