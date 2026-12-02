import { reduceChips } from './reducer-chips';
import { reduceNav } from './reducer-nav';
import { reduceSelect } from './reducer-select';
import type { Action, Effect, ReducerConfig, Result, TagsState } from './state';
import { result } from './state';
import type { InputChangeReason, OpenChangeReason } from './types';

/** Why the draft changed, for `onInputChange`. */
export function inputReason(action: Action): InputChangeReason {
  switch (action.type) {
    case 'INPUT':
      return 'type';
    case 'CLEAR_DRAFT':
      return 'clear';
    case 'RESET':
      return 'reset';
    case 'COMMIT_MANY':
      return 'paste';
    default:
      return 'commit';
  }
}

/** Why the popup opened or closed, for `onOpenChange`. */
export function openReason(action: Action): OpenChangeReason {
  switch (action.type) {
    case 'OPEN':
    case 'CLOSE':
      return action.reason;
    case 'INPUT':
      return 'type';
    case 'MOVE_ACTIVE':
      return 'arrow';
    case 'BLUR':
      return 'blur';
    case 'CLEAR_DRAFT':
      return 'escape';
    default:
      return 'select';
  }
}

/** Adds the derived input, open and highlight effects after any transition. */
function withDerivedEffects(
  before: TagsState,
  action: Action,
  cfg: ReducerConfig,
  out: Result,
): Result {
  const effects: Effect[] = [...out.effects];
  const after = out.state;
  if (after.draft !== before.draft) {
    effects.push({ type: 'inputChange', text: after.draft, reason: inputReason(action) });
  }
  if (after.open !== before.open) {
    effects.push({ type: 'openChange', open: after.open, reason: openReason(action) });
  }
  if (after.activeIndex !== before.activeIndex) {
    effects.push({
      type: 'highlight',
      option: after.activeIndex === null ? null : (cfg.options[after.activeIndex] ?? null),
    });
  }
  return result(after, effects);
}

/** Pure transition: (state, action, config) to the next state plus effects for the host to run. */
export function reduce(state: TagsState, action: Action, cfg: ReducerConfig): Result {
  const out =
    reduceNav(state, action, cfg) ??
    reduceSelect(state, action, cfg) ??
    reduceChips(state, action, cfg) ??
    result(state);
  return withDerivedEffects(state, action, cfg, out);
}
