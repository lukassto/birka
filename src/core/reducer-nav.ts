import { hasDelimiter, splitWithRemainder } from './split';
import type { Action, MoveTarget, ReducerConfig, Result, TagsState } from './state';
import { isMaxReached, result } from './state';
import { commitPieces } from './reducer-commit';

function enabledIndexes(cfg: ReducerConfig): number[] {
  return cfg.options.flatMap((o, i) => (o.tag.disabled === true ? [] : [i]));
}

function nextActive(state: TagsState, cfg: ReducerConfig, move: MoveTarget): number | null {
  const enabled = enabledIndexes(cfg);
  const first = enabled[0];
  const last = enabled.at(-1);
  if (first === undefined || last === undefined) return null;
  const at = state.activeIndex === null ? -1 : enabled.indexOf(state.activeIndex);
  const step = (delta: number): number | null => {
    const target = at + delta;
    if (cfg.loop && Math.abs(delta) === 1)
      return enabled[(target + enabled.length) % enabled.length] ?? null;
    return enabled[Math.min(Math.max(target, 0), enabled.length - 1)] ?? null;
  };
  switch (move) {
    case 'first':
      return first;
    case 'last':
      return last;
    case 'next':
      return at === -1 ? first : step(1);
    case 'prev':
      return at === -1 ? last : step(-1);
    case 'pageDown':
      return step(cfg.pageSize);
    case 'pageUp':
      return at === -1 ? last : step(-cfg.pageSize);
  }
}

function typed(state: TagsState, cfg: ReducerConfig, text: string, literal: boolean): Result {
  if (cfg.disabled || cfg.readOnly) return result(state);
  // At the limit nothing new is typed. A draft from before the limit can still be edited.
  if (isMaxReached(state, cfg) && cfg.maxTagsBehavior === 'block' && state.draft === '')
    return result(state);
  const base: TagsState = {
    ...state,
    draft: text,
    open: cfg.openOnType,
    activeIndex: null,
    error: null,
    selection: [],
    pendingDelete: null,
  };
  if (literal || state.composing || !hasDelimiter(text, cfg.delimiters)) return result(base);
  const { complete, remainder } = splitWithRemainder(text, cfg.delimiters);
  if (complete.length === 0) return result({ ...base, draft: remainder });
  return commitPieces(base, cfg, complete, 'typed', {
    draft: remainder,
    rejectedDraft: complete.length === 1 ? `${complete[0] ?? ''}${remainder}` : undefined,
  });
}

export function reduceNav(state: TagsState, action: Action, cfg: ReducerConfig): Result | null {
  switch (action.type) {
    case 'INPUT':
      return typed(state, cfg, action.text, action.literal === true);
    case 'COMPOSE_START':
      return result({ ...state, composing: true });
    case 'COMPOSE_END':
      return result({ ...state, composing: false });
    case 'OPEN': {
      if (cfg.disabled || cfg.readOnly) return result(state);
      const move = action.highlight === 'none' ? null : action.highlight;
      const next = { ...state, open: true, activeIndex: null };
      return result({ ...next, activeIndex: move ? nextActive(next, cfg, move) : null });
    }
    case 'CLOSE':
      return result({ ...state, open: false, activeIndex: null });
    case 'MOVE_ACTIVE':
      return result({ ...state, open: true, activeIndex: nextActive(state, cfg, action.move) });
    case 'SET_ACTIVE':
      return result({ ...state, activeIndex: action.index });
    case 'CLEAR_DRAFT':
      return result({ ...state, draft: '', open: false, activeIndex: null, error: null });
    case 'CLEAR_FLASH':
      return result({ ...state, flashId: null });
    case 'FOCUS_CHANGED':
      return result({ ...state, focus: action.focus });
    case 'BLUR': {
      const closed: TagsState = {
        ...state,
        open: false,
        activeIndex: null,
        selection: [],
        pendingDelete: null,
        focus: { zone: 'none' },
      };
      if (cfg.addOnBlur && state.draft.trim() !== '' && !state.composing) {
        return commitPieces(closed, cfg, [state.draft], 'typed', {});
      }
      return result(closed);
    }
    default:
      return null;
  }
}
