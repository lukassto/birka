export type LocaleCode = 'en' | 'de' | 'ru';
export type MatchStrategyName = 'prefix' | 'word-prefix' | 'contains' | 'fuzzy';
export type DelimiterKey = 'Enter' | ',' | ';' | ' ' | 'Tab';
export type SourceKind = 'static' | 'async' | 'huge';
export type PortalChoice = 'off' | 'top-layer' | 'container';
export type ReducerChoice = 'none' | 'block-duplicates' | 'upper-case' | 'keep-open';

export interface Latency {
  min: number;
  max: number;
  step: number;
  initial: number;
}

export interface PlaygroundState {
  maxTags: number;
  delimiters: readonly DelimiterKey[];
  matchStrategy: MatchStrategyName;
  source: SourceKind;
  latencyMs: number;
  failRequests: boolean;
  locale: LocaleCode;
  rtl: boolean;
  disabled: boolean;
  readOnly: boolean;
  preset: string;
  reorderable: boolean;
  moveButtons: boolean;
  history: boolean;
  asyncValidate: boolean;
  pasteQuote: boolean;
  groups: boolean;
  rich: boolean;
  recent: boolean;
  showOnFocus: boolean;
  portal: PortalChoice;
  reducer: ReducerChoice;
}
