import type { BaseMessages } from './messages';

/** English texts of the base component. Features bring their own, see `Feature.messages`. */
export const en: BaseMessages = {
  tagsLabel: 'Selected tags',
  suggestionsLabel: 'Suggestions',
  removeTag: 'Remove {label}',
  createOption: 'Add "{text}"',
  noResults: 'No suggestions',
  loading: 'Loading suggestions',
  error: 'Suggestions could not be loaded',
  resultsCount: {
    one: '{count} suggestion available. Use up and down arrows to review.',
    other: '{count} suggestions available. Use up and down arrows to review.',
  },
  recentCount: {
    one: '{count} recent tag available. Use up and down arrows to review.',
    other: '{count} recent tags available. Use up and down arrows to review.',
  },
  tagAdded: {
    one: '{label} added. {count} tag.',
    other: '{label} added. {count} tags.',
  },
  tagRemoved: {
    one: '{label} removed. {count} tag.',
    other: '{label} removed. {count} tags.',
  },
  tagsAddedBulk: '{added} tags added, {skipped} skipped.',
  tagSelectedForDelete: '{label} selected. Press Backspace again to remove.',
  tagsSelected: {
    one: '{count} tag selected.',
    other: '{count} tags selected.',
  },
  duplicate: '{label} is already added.',
  maxReached: 'Maximum of {max} tags reached.',
  invalid: '{reason}',
  notValidated: '{label} could not be checked.',
  tooShort: 'Enter at least {min} characters.',
  tooLong: 'Use at most {max} characters.',
  notAllowed: '{label} is not in the list.',
  created: 'Created {label}',
  editStart: 'Editing {label}. Press Enter to save, Escape to cancel.',
  editCommit: '{label} saved.',
  editCancel: 'Edit cancelled.',
  cleared: 'All tags removed.',
  required: 'Add at least one tag.',
};
