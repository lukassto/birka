import { en as base } from '../core/en';
import { groupMessages } from '../core/groups';
import { historyMessages } from '../core/history';
import type { Messages } from '../core/messages';
import { reorderMessages } from '../core/reorder';
import { asyncValidateMessages } from '../core/validate-async';

/** The complete English catalogue: the base texts and those of every optional feature. */
export const en: Messages = {
  ...base,
  ...groupMessages,
  ...reorderMessages,
  ...historyMessages,
  ...asyncValidateMessages,
};
