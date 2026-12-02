import { PRESETS } from '../data/presets.ts';
import { STATE_REDUCERS } from './stateReducers.ts';
import type { PlaygroundState } from './types.ts';

export const DEFAULT_PLAYGROUND: PlaygroundState = {
  maxTags: 0,
  delimiters: ['Enter', ','],
  matchStrategy: 'word-prefix',
  source: 'static',
  latencyMs: 600,
  failRequests: false,
  locale: 'en',
  rtl: false,
  disabled: false,
  readOnly: false,
  preset: PRESETS[0]?.id ?? 'default',
  reorderable: false,
  moveButtons: false,
  history: false,
  asyncValidate: false,
  pasteQuote: false,
  groups: false,
  rich: false,
  recent: false,
  showOnFocus: true,
  portal: 'off',
  reducer: 'none',
};

/** The static list is the only source with groups, icons and descriptions. */
export const isRich = (s: PlaygroundState): boolean => s.source === 'static' && (s.groups || s.rich);

/** Names of the features the current props need, in the order they are imported. */
export function featureNames(s: PlaygroundState): string[] {
  return [
    s.reorderable ? 'reorder' : '',
    s.history ? 'history' : '',
    s.asyncValidate ? 'asyncValidate' : '',
    s.source === 'static' && s.groups ? 'groups' : '',
    s.portal !== 'off' ? 'portal' : '',
    s.reducer !== 'none' ? 'stateReducer' : '',
  ].filter((name) => name !== '');
}

const quote = (value: string) => JSON.stringify(value);

/** Renders the playground state as the JSX a consumer would write. Defaults are omitted. */
export function propsToCode(s: PlaygroundState): string {
  const lines: string[] = ['<TagsInput', '  aria-label="Technologies"'];
  if (s.source === 'async') {
    lines.push('  suggestions={(query, { signal }) => search(query, signal)}');
    lines.push('  suggestionsKey={endpoint}');
  }
  else if (s.source === 'huge') {
    lines.push('  suggestions={FIFTY_THOUSAND}');
    lines.push('  listbox={VirtualListbox}');
    lines.push('  maxSuggestions={Infinity}');
  }
  else lines.push(isRich(s) ? '  suggestions={TECH}' : '  suggestions={LANGUAGES}');

  const features = featureNames(s);
  if (features.length > 0) lines.push(`  features={[${features.join(', ')}]}`);
  if (s.source === 'static' && s.groups) lines.push('  groups={GROUPS}');
  if (s.source === 'static' && s.rich) lines.push('  renderIcon={renderIcon}');
  if (s.recent) lines.push('  recent={recent}');
  if (!s.showOnFocus) lines.push('  showOnFocus={false}');
  if (s.portal === 'top-layer') lines.push('  portal');
  if (s.portal === 'container') lines.push('  portal={container}');
  if (s.reorderable) lines.push('  reorderable');
  if (s.reorderable && s.moveButtons) lines.push('  moveButtons');
  if (s.history) lines.push('  history');
  if (s.asyncValidate) lines.push('  validate={checkOnServer}');
  if (s.pasteQuote) lines.push('  pasteQuote');
  if (s.reducer !== 'none') {
    if (s.reducer === 'block-duplicates') lines.push('  allowDuplicates');
    lines.push(`  stateReducer={${STATE_REDUCERS[s.reducer].name}}`);
  }
  if (s.matchStrategy !== DEFAULT_PLAYGROUND.matchStrategy) lines.push(`  matchStrategy=${quote(s.matchStrategy)}`);
  if (s.maxTags > 0) lines.push(`  maxTags={${s.maxTags}}`);
  if (s.delimiters.join('|') !== DEFAULT_PLAYGROUND.delimiters.join('|')) {
    lines.push(`  delimiters={[${s.delimiters.map(quote).join(', ')}]}`);
  }
  if (s.locale !== 'en') lines.push(`  locale=${quote(s.locale)}`);
  if (s.rtl) lines.push('  dir="rtl"');
  if (s.disabled) lines.push('  disabled');
  if (s.readOnly) lines.push('  readOnly');
  lines.push('/>');
  return lines.join('\n');
}
