import type { ReducerConfig, TagsState, Action } from '../core/state';
import type { TagLike } from '../core/types';
import type { TagsInputHandle, ValidationReport } from './types';

interface HandleDeps {
  dispatch: (action: Action) => void;
  read: () => TagsState;
  focus: () => void;
  blur: () => void;
  getConfig: () => ReducerConfig;
}

export function createHandle({
  dispatch,
  read,
  getConfig,
  focus,
  blur,
}: HandleDeps): TagsInputHandle {
  return {
    focus,
    blur,
    clearInput: () => {
      dispatch({ type: 'CLEAR_DRAFT' });
    },
    commit: () => {
      dispatch({ type: 'COMMIT_DRAFT' });
      return Promise.resolve(read().draft.trim() === '');
    },
    validate: (): ValidationReport => {
      const { validate } = getConfig().pipeline;
      const tags = read().tags;
      const errors = tags.flatMap((tag) => {
        const verdict = validate?.(tag, { tags, signal: new AbortController().signal });
        return typeof verdict === 'string' ? [{ tag, message: verdict }] : [];
      });
      return { valid: errors.length === 0, errors };
    },
    add: (tag: TagLike) => {
      dispatch({
        type: 'COMMIT_MANY',
        texts: [tag],
        source: 'api',
      });
    },
    remove: (id) => {
      dispatch({ type: 'REMOVE', id, source: 'api' });
    },
    clear: () => {
      dispatch({ type: 'CLEAR' });
    },
  };
}
