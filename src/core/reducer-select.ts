import { commitPieces, focusAfterRemove, removeTags } from './reducer-commit';
import type { Action, ReducerConfig, Result, TagsState } from './state';
import { result } from './state';
import type { Option } from './types';

function selectOption(state: TagsState, cfg: ReducerConfig, option: Option): Result {
  if (option.tag.disabled === true || cfg.disabled || cfg.readOnly) return result(state);
  const keepOpen = !cfg.closeOnSelect;
  if (option.kind === 'create') {
    return commitPieces(state, cfg, [state.draft], 'create', { created: true, keepOpen });
  }
  if (option.selected) {
    const key = cfg.pipeline.getKey(option.tag);
    const match = state.tags.find((t) => cfg.pipeline.getKey(t) === key);
    return match
      ? removeTags({ ...state, draft: '' }, [match.id], 'button', 'input')
      : result(state);
  }
  return commitPieces(state, cfg, [option.tag], 'suggestion', { created: false, keepOpen });
}

function commitDraft(state: TagsState, cfg: ReducerConfig): Result {
  if (state.composing || cfg.disabled || cfg.readOnly || state.draft.trim() === '')
    return result(state);
  return commitPieces(state, cfg, [state.draft], 'typed', {});
}

export function reduceSelect(state: TagsState, action: Action, cfg: ReducerConfig): Result | null {
  switch (action.type) {
    case 'SELECT_ACTIVE': {
      const option = state.activeIndex === null ? undefined : cfg.options[state.activeIndex];
      return option ? selectOption(state, cfg, option) : commitDraft(state, cfg);
    }
    case 'SELECT_OPTION': {
      const option = cfg.options[action.index];
      return option ? selectOption(state, cfg, option) : result(state);
    }
    case 'COMMIT_DRAFT':
      return commitDraft(state, cfg);
    case 'COMMIT_MANY':
      if (cfg.disabled || cfg.readOnly) return result(state);
      return commitPieces(state, cfg, action.texts, action.source, {
        draft: action.source === 'paste' ? '' : state.draft,
      });
    case 'REMOVE': {
      if (cfg.disabled || cfg.readOnly) return result(state);
      const focus = action.source === 'button' ? 'input' : focusAfterRemove(state.tags, action.id);
      return removeTags(state, [action.id], action.source, focus);
    }
    case 'REMOVE_SELECTED':
      if (cfg.disabled || cfg.readOnly) return result(state);
      return removeTags(state, state.selection, 'backspace', 'input');
    case 'CLEAR':
      return cfg.disabled || cfg.readOnly
        ? result(state)
        : removeTags(
            state,
            state.tags.map((t) => t.id),
            'clear',
            'input',
          );
    case 'BACKSPACE_EMPTY': {
      const last = state.tags.at(-1);
      if (!last || cfg.disabled || cfg.readOnly) return result(state);
      if (cfg.backspaceRemovesImmediately || state.pendingDelete === last.id) {
        return removeTags(state, [last.id], 'backspace', 'input');
      }
      return result({ ...state, pendingDelete: last.id }, [
        { type: 'announce', ref: { key: 'tagSelectedForDelete', params: { label: last.label } } },
      ]);
    }
    case 'RESET':
      return result(
        {
          ...state,
          tags: action.tags,
          draft: '',
          selection: [],
          pendingDelete: null,
          editing: null,
          error: null,
        },
        [{ type: 'change', tags: action.tags, detail: { reason: 'reset' } }],
      );
    case 'SYNC': {
      const ids = new Set(action.tags.map((t) => t.id));
      return result({
        ...state,
        tags: action.tags,
        selection: state.selection.filter((id) => ids.has(id)),
      });
    }
    default:
      return null;
  }
}
