import type { TagsState } from '../core/state';
import { tagValue } from '../core/tags';
import type { Tag, TagLike } from '../core/types';

/**
 * A controlled value that the component did not produce itself. What pointed at tags that are
 * gone is dropped (selection, the tag marked for deletion, an open editor), and so is the undo
 * history: undo only takes back changes made here, never one the owner of the value made.
 */
export function external(state: TagsState, own: readonly Tag[]): TagsState {
  if (state.tags === own) return state;
  const ids = new Set(state.tags.map((t) => t.id));
  const next: TagsState = {
    ...state,
    selection: state.selection.filter((id) => ids.has(id)),
    pendingDelete:
      state.pendingDelete !== null && ids.has(state.pendingDelete) ? state.pendingDelete : null,
    editing: state.editing && ids.has(state.editing.id) ? state.editing : null,
  };
  delete next.history;
  return next;
}

/** True when the controlled value is exactly what these tags give out, item by item. */
export function sameValue(value: readonly TagLike[], tags: readonly Tag[]): boolean {
  return (
    value.length === tags.length &&
    value.every((item, i) => {
      const tag = tags[i];
      if (!tag) return false;
      if (typeof item === 'string') return tagValue(tag) === item;
      return (item.id === '' || item.id === tag.id) && item.label === tag.label;
    })
  );
}
