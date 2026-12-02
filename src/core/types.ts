/** A tag, the unit this library adds, removes and submits. */
export interface Tag<D = unknown> {
  /** Stable id, unique within the value. Generated from the key when absent. */
  id: string;
  /** Text shown in the chip and in suggestions. */
  label: string;
  /** Submitted value. Defaults to the label. */
  value?: string;
  /** Secondary text shown in the suggestion list and as chip tooltip. */
  description?: string;
  /** Id of the suggestion group this tag belongs to. `getGroup` overrides it. */
  group?: string;
  /** Opaque payload owned by the consumer. */
  data?: D;
  /** A disabled suggestion cannot be selected, a disabled chip cannot be removed. */
  disabled?: boolean;
  /** True when the tag was created from free text. Set by the library. */
  created?: boolean;
}

/** Anything accepted where a tag is expected. A string is shorthand for its label. */
export type TagLike = string | Tag;

export type ValueType = 'string' | 'tag';

export type MatchStrategy = 'prefix' | 'word-prefix' | 'contains' | 'fuzzy';

/** Half-open [start, end) range in UTF-16 code units of the original label. */
export type Range = readonly [start: number, end: number];

export interface Match {
  score: number;
  ranges: readonly Range[];
}

export type RejectReason = 'empty' | 'duplicate' | 'max' | 'invalid' | 'length' | 'not-allowed';

export type AddSource = 'typed' | 'suggestion' | 'paste' | 'create' | 'edit' | 'api';

export type RemoveSource = 'backspace' | 'delete' | 'button' | 'clear' | 'edit' | 'api';

export type ChangeReason =
  'add' | 'remove' | 'paste' | 'clear' | 'edit' | 'reset' | 'reorder' | 'undo' | 'redo';

export interface ChangeDetail {
  reason: ChangeReason;
  added?: readonly Tag[];
  removed?: readonly Tag[];
}

export type InputChangeReason = 'type' | 'clear' | 'commit' | 'paste' | 'reset' | 'reject';

export type OpenChangeReason = 'type' | 'arrow' | 'focus' | 'blur' | 'escape' | 'select' | 'max';

/** One entry in the suggestion list. */
export interface Option {
  /** Stable key within the list. */
  key: string;
  kind: 'suggestion' | 'create';
  tag: Tag;
  match: Match | null;
  /** True when the tag is already part of the value (only with hideSelected false). */
  selected: boolean;
  /** True for an entry of `recent`, listed for an empty query. */
  recent?: boolean;
  /** The group this option is listed under. Absent for ungrouped options and the create row. */
  group?: SuggestionGroup;
}

/** A group of suggestions as listed: its heading text and counts. One object per group and list. */
export interface SuggestionGroup {
  id: string;
  /** Heading text. The id when `groups` names no label. */
  label: string;
  /** Options of this group in the list. */
  count: number;
  /** Options of this group that matched, before `maxPerGroup` and `maxSuggestions` cut them. */
  total: number;
}
