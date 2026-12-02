import { historyKeys, historyMessages, withHistory } from '../../core/history';
import type { Feature } from '../feature';

/** Undo and redo for tag changes. Register it and set `history`. */
export const history: Feature = {
  name: 'history',
  order: 0,
  reducer: withHistory,
  keys: historyKeys,
  messages: historyMessages,
};
