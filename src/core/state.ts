import type { Strategy } from './match';
import type { MessageRef } from './messages';
import type { PendingRun, PipelineConfig } from './pipeline';
import type { StateReducer } from './state-reducer';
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
} from './types';

type FocusTarget = { zone: 'none' } | { zone: 'input' } | { zone: 'chip'; id: string };

export interface TagsState {
  tags: Tag[];
  draft: string;
  open: boolean;
  activeIndex: number | null;
  focus: FocusTarget;
  selection: string[];
  /** Chip that the next Backspace will remove. */
  pendingDelete: string | null;
  editing: { id: string; text: string } | null;
  composing: boolean;
  error: MessageRef | null;
  flashId: string | null;
  /** Tags whose asynchronous validation is still running. Set by `birka/async-validate`. */
  pending?: readonly Tag[];
  /**
   * Ids in the order their checks started, kept while any check runs, so tags land in the
   * order they were entered whatever order the verdicts arrive in. Set by `birka/async-validate`.
   */
  pendingOrder?: readonly string[];
  /** Edits whose asynchronous validation is still running. Set by `birka/async-validate`. */
  pendingEdits?: readonly PendingEdit[];
  /** Past and future tag lists. Set by `birka/history`. */
  history?: HistoryState;
}

/** An edited label that waits for its verdict. The tag keeps its old label until then. */
export interface PendingEdit {
  /** Id of the tag that is edited. */
  id: string;
  /** The text as it was typed. */
  text: string;
}

export interface HistoryState {
  past: readonly (readonly Tag[])[];
  future: readonly (readonly Tag[])[];
}

export function createInitialState(tags: Tag[] = [], draft = ''): TagsState {
  return {
    tags,
    draft,
    open: false,
    activeIndex: null,
    focus: { zone: 'none' },
    selection: [],
    pendingDelete: null,
    editing: null,
    composing: false,
    error: null,
    flashId: null,
  };
}

export interface ReducerConfig {
  options: readonly Option[];
  pipeline: PipelineConfig;
  /** Character delimiters (Enter and Tab are handled by the keymap). */
  delimiters: readonly string[];
  maxPasteItems: number;
  copyJoin: string;
  allowCreate: boolean;
  openOnType: boolean;
  closeOnSelect: boolean;
  loop: boolean;
  pageSize: number;
  backspaceRemovesImmediately: boolean;
  addOnBlur: boolean;
  maxTagsBehavior: 'block' | 'replace-last';
  editable: boolean;
  removeOnEmptyEdit: boolean;
  readOnly: boolean;
  disabled: boolean;
  strategy?: Strategy | undefined;
  /** Tags can be moved (`birka/reorder`). */
  reorderable?: boolean;
  /** Maximum undo steps, 0 or absent when history is off (`birka/history`). */
  historyLimit?: number;
  /** Has the last word on every transition (`birka/state-reducer`). */
  stateReducer?: StateReducer | undefined;
}

export type MoveTarget = 'next' | 'prev' | 'first' | 'last' | 'pageDown' | 'pageUp';
export type MoveTagTarget = 'first' | 'last' | 'prev' | 'next' | { index: number };
export type ChipTarget = 'first' | 'last' | 'prev' | 'next' | { id: string };

export type Action =
  | {
      type: 'INPUT';
      text: string;
      /** Skip delimiter splitting (literal paste). */ literal?: boolean;
    }
  | { type: 'COMPOSE_START' }
  | { type: 'COMPOSE_END' }
  | { type: 'OPEN'; reason: OpenChangeReason; highlight: 'none' | 'first' | 'last' }
  | { type: 'CLOSE'; reason: OpenChangeReason }
  | { type: 'MOVE_ACTIVE'; move: MoveTarget }
  | { type: 'SET_ACTIVE'; index: number | null }
  | { type: 'SELECT_ACTIVE' }
  | { type: 'SELECT_OPTION'; index: number }
  | { type: 'COMMIT_DRAFT' }
  | { type: 'COMMIT_MANY'; texts: readonly TagLike[]; source: AddSource }
  | { type: 'CLEAR_DRAFT' }
  | { type: 'REMOVE'; id: string; source: RemoveSource }
  | { type: 'REMOVE_SELECTED' }
  | { type: 'BACKSPACE_EMPTY' }
  | { type: 'CLEAR' }
  | { type: 'FOCUS_CHIP'; target: ChipTarget }
  | { type: 'FOCUS_INPUT' }
  | { type: 'FOCUS_CHANGED'; focus: FocusTarget }
  | { type: 'SELECT_CHIPS'; mode: 'all' | 'clear' | 'toggle'; id?: string }
  | { type: 'EXTEND_SELECTION'; direction: 'prev' | 'next' }
  | { type: 'COPY_SELECTION'; cut: boolean }
  | { type: 'EDIT_START'; id: string }
  | { type: 'EDIT_CHANGE'; text: string }
  | { type: 'EDIT_COMMIT'; refocus: boolean }
  | { type: 'EDIT_CANCEL' }
  | { type: 'BLUR' }
  | { type: 'CLEAR_FLASH' }
  | { type: 'MOVE_TAG'; id: string; to: MoveTagTarget }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'VALIDATED'; id: string; verdict: true | string }
  | { type: 'CANCEL_PENDING'; /** A tag id, or `all`. */ id: string }
  | { type: 'RESET'; tags: Tag[] }
  | { type: 'SYNC'; tags: Tag[] };

/** The name of every action, for a `switch` in a `stateReducer`. */
export type ActionType = Action['type'];

export type Effect =
  | { type: 'change'; tags: Tag[]; detail: ChangeDetail }
  | { type: 'add'; tag: Tag; source: AddSource }
  | { type: 'remove'; tag: Tag; source: RemoveSource }
  | { type: 'edit'; previous: Tag; next: Tag }
  | { type: 'inputChange'; text: string; reason: InputChangeReason }
  | { type: 'openChange'; open: boolean; reason: OpenChangeReason }
  | { type: 'highlight'; option: Option | null }
  | { type: 'reject'; raw: string; reason: RejectReason; count: number }
  | { type: 'duplicate'; tag: Tag; existing: Tag }
  | { type: 'announce'; ref: MessageRef }
  | { type: 'focus'; target: 'input' | { chip: string } }
  | { type: 'copy'; text: string }
  | { type: 'reorder'; tag: Tag; from: number; to: number; tags: Tag[] }
  | { type: 'validate'; tag: Tag; raw: string; run: PendingRun }
  | { type: 'cancelValidate'; id: string };

export interface Result {
  state: TagsState;
  effects: Effect[];
}

/** A pure transition. Optional features wrap it with an `Enhancer`. */
export type Reducer = (state: TagsState, action: Action, cfg: ReducerConfig) => Result;
export type Enhancer = (next: Reducer) => Reducer;

export function result(state: TagsState, effects: Effect[] = []): Result {
  return { state, effects };
}

export function isMaxReached(state: TagsState, cfg: ReducerConfig): boolean {
  return state.tags.length >= cfg.pipeline.maxTags;
}

/** The popup is only open when there is something to show. */
export function isOpen(state: TagsState, options: readonly Option[]): boolean {
  return state.open && options.length > 0;
}
