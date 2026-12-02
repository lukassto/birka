import type { KeyExtension } from '../core/keymap';
import type { Feature } from './feature';
import type { Ids } from '../core/ids';
import type { MessageKey } from '../core/messages';
import type { Option } from '../core/types';
import type { Action, ReducerConfig, TagsState } from '../core/state';
import type { Box } from './useLatest';

export type DataAttrs = Record<`data-${string}`, string | boolean | undefined>;

/** Everything the prop getters need, assembled once per render by `useTagsInput`. */
export interface GetterContext {
  ids: Ids;
  state: TagsState;
  read: () => TagsState;
  dispatch: (action: Action) => void;
  cfg: ReducerConfig;
  options: readonly Option[];
  open: boolean;
  activeIndex: number | null;
  maxReached: boolean;
  /** Typing is blocked because the tag limit is reached. */
  limitReached: boolean;
  limitText: string | null;
  popupVisible: boolean;
  popupStatus: 'loading' | 'error' | 'empty' | null;
  popupStatusText: string;
  isLoading: boolean;
  openOnFocus: boolean;
  delimiters: readonly string[];
  tabBehavior: 'leave' | 'accept';
  pasteSplit: boolean;
  /** Quote character for pasted text, or undefined when quoting is off. */
  pasteQuote: string | undefined;
  dir: 'ltr' | 'rtl' | 'auto' | undefined;
  placeholder: string | undefined;
  ariaLabel: string | undefined;
  ariaLabelledby: string | undefined;
  ariaDescribedby: string | undefined;
  required: boolean;
  /** Id of the owning form when the component sits outside of it. */
  form: string | undefined;
  invalid: boolean;
  errorText: string | null;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  inputRef: Box<HTMLInputElement | null>;
  rootRef: Box<HTMLDivElement | null>;
  /** The popup, which a portal may render outside of the root. */
  popupRef: Box<HTMLDivElement | null>;
  compositionEndAt: Box<number>;
  /** Set by a paste in `insert` mode so the next input event is not split. */
  literalInput: Box<boolean>;
  features: readonly Feature[];
  keyExtensions: readonly KeyExtension[];
  /** Private state of registered features. */
  store: Map<string, unknown>;
  onFocus: (() => void) | undefined;
  onBlur: (() => void) | undefined;
}
