import { withStateReducer } from '../../core/state-reducer';
import type { Feature } from '../feature';

/**
 * Lets the `stateReducer` option change the outcome of every action. It wraps every other
 * feature, so it also sees an undo, a move and an asynchronous verdict.
 */
export const stateReducer: Feature = {
  name: 'stateReducer',
  order: -1,
  reducer: withStateReducer,
};
