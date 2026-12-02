import type { GroupFn, GroupLike } from '../core/groups';
import type { Strategy } from '../core/match';
import type { PartialMessages } from '../core/messages';
import type { EmptyQueryBehavior, ShowCreateOption } from '../core/options';
import type { Transform, Validate } from '../core/pipeline';
import type { StateReducer } from '../core/state-reducer';
import type { KeyFn } from '../core/tags';
import type { Feature } from './feature';
import type {
  AddSource,
  ChangeDetail,
  InputChangeReason,
  Option,
  OpenChangeReason,
  RejectReason,
  RemoveSource,
  Tag,
  TagLike,
  ValueType,
} from '../core/types';

export interface SuggestionContext {
  signal: AbortSignal;
  selected: readonly Tag[];
}

export type SuggestionFn<T extends TagLike = TagLike> = (
  query: string,
  ctx: SuggestionContext,
) => Promise<readonly T[]> | readonly T[];

export type SuggestionSource<T extends TagLike = TagLike> = readonly T[] | SuggestionFn<T>;

export type Serialize = 'multiple' | 'json' | 'csv';

/** Options of `useTagsInput`. T is `string` or `Tag` and decides the shape of the value. */
export interface TagsInputOptions<T extends TagLike = string> {
  value?: readonly T[] | undefined;
  defaultValue?: readonly T[] | undefined;
  onChange?: ((next: T[], detail: ChangeDetail) => void) | undefined;
  /** Forces the output shape. Inferred from value, defaultValue and suggestions when absent. */
  valueType?: ValueType | undefined;
  inputValue?: string | undefined;
  defaultInputValue?: string | undefined;
  onInputChange?: ((text: string, reason: InputChangeReason) => void) | undefined;

  suggestions?: SuggestionSource<T> | undefined;
  /** Changing it clears the suggestion cache and refetches the current query. */
  suggestionsKey?: unknown;
  debounceMs?: number | undefined;
  minQueryLength?: number | undefined;
  openOnFocus?: boolean | undefined;
  /** Opens the list on focus with what an empty query shows. Wins over `openOnFocus`. */
  showOnFocus?: boolean | undefined;
  /** Recently used tags, newest first. Listed first for an empty query, also with a function source. */
  recent?: readonly T[] | undefined;
  maxRecent?: number | undefined;
  maxSuggestions?: number | undefined;
  /**
   * Order and heading text of suggestion groups. Groups that are not listed follow in source
   * order. Grouping needs the `groups` feature.
   */
  groups?: readonly GroupLike[] | undefined;
  /** Group id of a suggestion. Defaults to `tag.group`. Keep the identity stable. */
  getGroup?: GroupFn | undefined;
  maxPerGroup?: number | undefined;
  emptyQueryBehavior?: EmptyQueryBehavior | undefined;
  filterAsyncResults?: boolean | undefined;
  cacheSize?: number | undefined;
  loading?: boolean | undefined;
  onSuggestionsError?: ((error: unknown) => void) | undefined;

  allowCreate?: boolean | undefined;
  showCreateOption?: ShowCreateOption | undefined;
  maxTags?: number | undefined;
  maxTagsBehavior?: 'block' | 'replace-last' | undefined;
  maxLength?: number | undefined;
  minLength?: number | undefined;
  allowDuplicates?: boolean | undefined;
  transform?: Transform | undefined;
  validate?: Validate | undefined;
  getKey?: KeyFn | undefined;
  /** Large rejections are aggregated: after 20 events per commit, `raw` is '' and `count` is the total. */
  onReject?: ((raw: string, reason: RejectReason, info: { count: number }) => void) | undefined;
  onDuplicate?: ((tag: Tag, existing: Tag) => void) | undefined;

  delimiters?: readonly string[] | undefined;
  pasteBehavior?: 'split' | 'insert' | undefined;
  maxPasteItems?: number | undefined;
  /** Quoted pieces survive paste splitting. `true` uses `"`, a string names the quote character. */
  pasteQuote?: boolean | string | undefined;
  addOnBlur?: boolean | undefined;
  tabBehavior?: 'leave' | 'accept' | undefined;
  backspaceRemovesImmediately?: boolean | undefined;
  closeOnSelect?: boolean | undefined;
  hideSelected?: boolean | undefined;
  openOnType?: boolean | undefined;
  loop?: boolean | undefined;
  copyJoin?: string | undefined;
  editable?: boolean | undefined;
  removeOnEmptyEdit?: boolean | undefined;

  /**
   * Optional capabilities: `birka/reorder`, `birka/history`, `birka/async-validate`,
   * `birka/groups`, `birka/portal` and `birka/state-reducer`.
   */
  features?: readonly Feature[] | undefined;
  /** Tags can be moved by drag or Alt+Arrow. Needs the `reorder` feature. */
  reorderable?: boolean | undefined;
  onReorder?: ((tag: Tag, info: ReorderInfo) => void) | undefined;
  /** Ctrl or Cmd+Z undoes tag changes. Needs the `history` feature. */
  history?: boolean | undefined;
  historyLimit?: number | undefined;
  /**
   * Has the last word on every state transition. Must be pure. Needs the `stateReducer` feature
   * from `birka/state-reducer`.
   */
  stateReducer?: StateReducer | undefined;

  matchStrategy?: Strategy | undefined;
  caseSensitive?: boolean | undefined;
  ignoreDiacritics?: boolean | undefined;
  locale?: string | undefined;
  messages?: PartialMessages | undefined;

  id?: string | undefined;
  name?: string | undefined;
  form?: string | undefined;
  serialize?: Serialize | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  required?: boolean | undefined;
  invalid?: boolean | undefined;
  dir?: 'ltr' | 'rtl' | 'auto' | undefined;
  placeholder?: string | undefined;
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  'aria-describedby'?: string | undefined;

  onAdd?: ((tag: Tag, info: { source: AddSource }) => void) | undefined;
  onRemove?: ((tag: Tag, info: { source: RemoveSource }) => void) | undefined;
  onEdit?: ((previous: Tag, next: Tag) => void) | undefined;
  onOpenChange?: ((open: boolean, reason: OpenChangeReason) => void) | undefined;
  onHighlightChange?: ((option: Option | null) => void) | undefined;
  onFocus?: (() => void) | undefined;
  onBlur?: (() => void) | undefined;
}

export interface ReorderInfo {
  from: number;
  to: number;
  tags: Tag[];
}

export interface ValidationReport {
  valid: boolean;
  errors: { tag: Tag; message: string }[];
}

/** Imperative handle, also exposed through the `ref` of the styled component. */
export interface TagsInputHandle {
  focus: () => void;
  blur: () => void;
  clearInput: () => void;
  /** Commits the draft text. Resolves to true when nothing is left in the draft. */
  commit: () => Promise<boolean>;
  validate: () => ValidationReport;
  /** Awaits asynchronous validators. Present with the `async-validate` feature. */
  validateAsync?: () => Promise<ValidationReport>;
  add: (tag: TagLike) => void;
  remove: (id: string) => void;
  clear: () => void;
}
