import { runPipeline } from './pipeline';
import { uniqueId } from './tags';
import type { Action, ChipTarget, Effect, ReducerConfig, Result, TagsState } from './state';
import { result } from './state';
import type { Tag } from './types';

function resolveChip(state: TagsState, target: ChipTarget): string | null {
  const ids = state.tags.map((t) => t.id);
  if (typeof target === 'object') return ids.includes(target.id) ? target.id : null;
  if (target === 'first') return ids[0] ?? null;
  if (target === 'last') return ids.at(-1) ?? null;
  const at = state.focus.zone === 'chip' ? ids.indexOf(state.focus.id) : -1;
  if (target === 'prev') return ids[Math.max(at - 1, 0)] ?? null;
  return ids[at + 1] ?? null;
}

function focusChip(state: TagsState, id: string | null): Result {
  if (id === null) {
    return result({ ...state, focus: { zone: 'input' }, pendingDelete: null }, [
      { type: 'focus', target: 'input' },
    ]);
  }
  return result(
    { ...state, focus: { zone: 'chip', id }, open: false, activeIndex: null, pendingDelete: null },
    [{ type: 'focus', target: { chip: id } }],
  );
}

function commitEdit(state: TagsState, cfg: ReducerConfig, refocus: boolean): Result {
  const editing = state.editing;
  const previous = state.tags.find((t) => t.id === editing?.id);
  if (!editing || !previous) return result({ ...state, editing: null });
  const done = (s: TagsState, effects: Effect[], focusId = previous.id): Result =>
    result(
      { ...s, editing: null },
      refocus ? [...effects, { type: 'focus', target: { chip: focusId } }] : effects,
    );
  const text = editing.text.trim();
  if (text === '' && cfg.removeOnEmptyEdit) {
    const tags = state.tags.filter((t) => t.id !== previous.id);
    return done({ ...state, tags }, [
      { type: 'remove', tag: previous, source: 'edit' },
      { type: 'change', tags, detail: { reason: 'remove', removed: [previous] } },
    ]);
  }
  if (text === '' || text === previous.label)
    return done(state, [{ type: 'announce', ref: { key: 'editCancel', params: {} } }]);
  const others = state.tags.filter((t) => t.id !== previous.id);
  const run = runPipeline([text], others, { ...cfg.pipeline, created: false });
  const added = run.added[0];
  if (!added) {
    const failure = run.rejected[0];
    return result(
      { ...state, error: failure?.message ?? null },
      failure ? [{ type: 'reject', raw: text, reason: failure.reason, count: 1 }] : [],
    );
  }
  // A label-derived id follows the label, so controlled string values keep matching their chip.
  const labelDerived =
    previous.id === previous.label || previous.id.startsWith(`${previous.label}~`);
  const id = labelDerived ? uniqueId(added.label, new Set(others.map((t) => t.id))) : previous.id;
  const next: Tag = { ...previous, ...added, id };
  if (previous.value !== undefined) next.value = added.value ?? added.label;
  else delete next.value;
  const tags = state.tags.map((t) => (t.id === previous.id ? next : t));
  return done(
    { ...state, tags, error: null },
    [
      { type: 'edit', previous, next },
      { type: 'change', tags, detail: { reason: 'edit', added: [next], removed: [previous] } },
      { type: 'announce', ref: { key: 'editCommit', params: { label: next.label } } },
    ],
    next.id,
  );
}

export function reduceChips(state: TagsState, action: Action, cfg: ReducerConfig): Result | null {
  switch (action.type) {
    case 'FOCUS_CHIP':
      return focusChip(state, resolveChip(state, action.target));
    case 'FOCUS_INPUT':
      return focusChip(state, null);
    case 'SELECT_CHIPS': {
      if (action.mode === 'clear') return result({ ...state, selection: [] });
      if (action.mode === 'all') {
        const ids = state.tags.map((t) => t.id);
        return result({ ...state, selection: ids }, [
          { type: 'announce', ref: { key: 'tagsSelected', params: { count: ids.length } } },
        ]);
      }
      const id = action.id ?? (state.focus.zone === 'chip' ? state.focus.id : undefined);
      if (id === undefined) return result(state);
      const selection = state.selection.includes(id)
        ? state.selection.filter((s) => s !== id)
        : [...state.selection, id];
      return result({ ...state, selection });
    }
    case 'EXTEND_SELECTION': {
      const from = state.focus.zone === 'chip' ? state.focus.id : null;
      const to = resolveChip(state, action.direction);
      if (from === null || to === null) return result(state);
      const selection = [...new Set([...state.selection, from, to])];
      return result({ ...focusChip(state, to).state, selection }, [
        { type: 'focus', target: { chip: to } },
      ]);
    }
    case 'COPY_SELECTION': {
      const ids =
        state.selection.length > 0
          ? state.selection
          : state.focus.zone === 'chip'
            ? [state.focus.id]
            : [];
      const text = state.tags
        .filter((t) => ids.includes(t.id))
        .map((t) => t.label)
        .join(cfg.copyJoin);
      return result(state, text === '' ? [] : [{ type: 'copy', text }]);
    }
    case 'EDIT_START': {
      const tag = state.tags.find((t) => t.id === action.id);
      if (!tag || !cfg.editable || cfg.disabled || cfg.readOnly) return result(state);
      return result({ ...state, editing: { id: tag.id, text: tag.label }, error: null }, [
        { type: 'announce', ref: { key: 'editStart', params: { label: tag.label } } },
      ]);
    }
    case 'EDIT_CHANGE':
      return state.editing
        ? result({ ...state, editing: { ...state.editing, text: action.text }, error: null })
        : result(state);
    case 'EDIT_COMMIT':
      return commitEdit(state, cfg, action.refocus);
    case 'EDIT_CANCEL': {
      const id = state.editing?.id;
      return result({ ...state, editing: null, error: null }, [
        { type: 'announce', ref: { key: 'editCancel', params: {} } },
        ...(id === undefined ? [] : [{ type: 'focus', target: { chip: id } } satisfies Effect]),
      ]);
    }
    default:
      return null;
  }
}
