import type { DelimiterKey, Latency, MatchStrategyName, LocaleCode, PortalChoice, ReducerChoice, SourceKind } from '../islands/types.ts';

export const DELIMITER_CHOICES: readonly { key: DelimiterKey; label: string }[] = [
  { key: 'Enter', label: 'Enter' },
  { key: ',', label: 'Comma' },
  { key: ';', label: 'Semicolon' },
  { key: ' ', label: 'Space' },
  { key: 'Tab', label: 'Tab' },
];

export const MATCH_CHOICES: readonly { value: MatchStrategyName; label: string }[] = [
  { value: 'word-prefix', label: 'Word prefix' },
  { value: 'prefix', label: 'Prefix' },
  { value: 'contains', label: 'Contains' },
  { value: 'fuzzy', label: 'Fuzzy' },
];

export const LOCALE_CHOICES: readonly { value: LocaleCode; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'Deutsch' },
  { value: 'ru', label: 'Русский' },
];

export const SOURCE_CHOICES: readonly { value: SourceKind; label: string }[] = [
  { value: 'static', label: 'Static list' },
  { value: 'async', label: 'Async (simulated)' },
  { value: 'huge', label: '50,000 options (virtual list)' },
];

export const PORTAL_CHOICES: readonly { value: PortalChoice; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'top-layer', label: 'Top layer' },
  { value: 'container', label: 'Container element' },
];

export const REDUCER_CHOICES: readonly { value: ReducerChoice; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'block-duplicates', label: 'Block duplicates, own message' },
  { value: 'upper-case', label: 'Upper case tags' },
  { value: 'keep-open', label: 'Keep list open after a pick' },
];

/** How long the simulated check of the `validate (async)` control takes, in ms. */
export const VALIDATE_MS = 900;
export const VALIDATE_ERROR = 'Tags with a digit are not accepted here.';

export const LATENCY: Latency = { min: 0, max: 2000, step: 100, initial: 600 };

export const MAX_TAGS_OPTIONS = { min: 0, max: 12, initial: 0 } as const;

export const PLAYGROUND_COPY = {
  logTitle: 'Events',
  logEmpty: 'Add or remove a tag to see onChange details here.',
  logClear: 'Clear',
  maxTagsHelp: '0 means unlimited',
  latencyHelp: 'Applies to async suggestions. Late responses for old queries are dropped.',
  failHelp: 'Every request rejects. The listbox shows the error message.',
  codeTitle: 'Current props',
  codeCopy: 'Copy',
  validateHelp: 'Each tag waits 0.9 s for a simulated check. A tag with a digit is rejected.',
  recentHelp: 'recent lists the tags you added last, also for the async source.',
  portalHelp: 'Top layer uses the Popover API. Container renders the popup into an element at the end of the page.',
  reducerHelp: 'A pure function that has the last word on every state change.',
  hugeHelp: 'Only the rows in view are rendered.',
  fieldLabel: 'Your stack',
  placeholder: 'Type to search',
} as const;
