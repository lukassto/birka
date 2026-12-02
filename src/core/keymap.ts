import { IME_KEY_CODE } from './config';
import * as DEFAULTS from './defaults';
import type { Action } from './state';

export interface KeyInfo {
  key: string;
  keyCode?: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  isComposing: boolean;
}

export interface KeyContext {
  zone: 'input' | 'chip';
  open: boolean;
  hasActive: boolean;
  draft: string;
  /** Caret collapsed at the logical start of the input. */
  caretAtStart: boolean;
  selectionCount: number;
  /** Id of the focused chip when zone is chip. */
  chipId?: string | undefined;
  hasTags: boolean;
  dir: 'ltr' | 'rtl';
  delimiters: readonly string[];
  tabBehavior: 'leave' | 'accept';
  editable: boolean;
  /** Milliseconds since the last compositionend, Infinity when none. */
  sinceCompositionEnd: number;
  /** Disabled or read-only: no selection or removal shortcuts. */
  locked: boolean;
  imeEnterGuardMs?: number;
  /** Key handlers of registered features, asked before the built-in map. */
  extensions?: readonly KeyExtension[];
  /** Feature switches read by the extensions. */
  reorderable?: boolean;
  history?: boolean;
}

/** A feature's key handler. `null` means: not mine. */
export type KeyExtension = (k: KeyInfo, c: KeyContext) => KeyDecision;

/** What to do with a key. `null` means: not ours, let the browser act. */
export type KeyDecision = { action: Action | null; preventDefault: boolean } | null;

const hit = (action: Action | null, preventDefault = true): KeyDecision => ({
  action,
  preventDefault,
});
const mod = (k: KeyInfo): boolean => k.ctrlKey || k.metaKey;

const LOCKED_CHIP_KEYS = [' ', 'Backspace', 'Delete', 'Enter', 'F2'];

function chipKey(k: KeyInfo, c: KeyContext): KeyDecision {
  const changes =
    LOCKED_CHIP_KEYS.includes(k.key) || (mod(k) && 'ax'.includes(k.key.toLowerCase()));
  if (c.locked && changes) return null;
  const prevKey = c.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  const nextKey = c.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  if (mod(k) && k.key.toLowerCase() === 'a') return hit({ type: 'SELECT_CHIPS', mode: 'all' });
  if (mod(k) && k.key.toLowerCase() === 'c') return hit({ type: 'COPY_SELECTION', cut: false });
  if (mod(k) && k.key.toLowerCase() === 'x') return hit({ type: 'COPY_SELECTION', cut: true });
  if (k.shiftKey && (k.key === prevKey || k.key === nextKey)) {
    return hit({ type: 'EXTEND_SELECTION', direction: k.key === prevKey ? 'prev' : 'next' });
  }
  switch (k.key) {
    case prevKey:
      return hit({ type: 'FOCUS_CHIP', target: 'prev' });
    case nextKey:
      return hit({ type: 'FOCUS_CHIP', target: 'next' });
    case 'Home':
      return hit({ type: 'FOCUS_CHIP', target: 'first' });
    case 'End':
      return hit({ type: 'FOCUS_CHIP', target: 'last' });
    case 'Backspace':
    case 'Delete':
      if (c.selectionCount > 1) return hit({ type: 'REMOVE_SELECTED' });
      return c.chipId === undefined
        ? null
        : hit({
            type: 'REMOVE',
            id: c.chipId,
            source: k.key === 'Backspace' ? 'backspace' : 'delete',
          });
    case ' ':
      return hit({ type: 'SELECT_CHIPS', mode: 'toggle' });
    case 'Enter':
    case 'F2':
      return c.editable && c.chipId !== undefined
        ? hit({ type: 'EDIT_START', id: c.chipId })
        : null;
    case 'Escape':
      return hit({ type: 'FOCUS_INPUT' });
    default:
      return k.key.length === 1 && !mod(k) && !k.altKey
        ? hit({ type: 'FOCUS_INPUT' }, false)
        : null;
  }
}

function openKey(k: KeyInfo, c: KeyContext): KeyDecision {
  switch (k.key) {
    case 'ArrowDown':
      return hit({ type: 'MOVE_ACTIVE', move: 'next' });
    case 'ArrowUp':
      return hit({ type: 'MOVE_ACTIVE', move: 'prev' });
    case 'PageDown':
      return hit({ type: 'MOVE_ACTIVE', move: 'pageDown' });
    case 'PageUp':
      return hit({ type: 'MOVE_ACTIVE', move: 'pageUp' });
    case 'Home':
      return mod(k) ? hit({ type: 'MOVE_ACTIVE', move: 'first' }) : null;
    case 'End':
      return mod(k) ? hit({ type: 'MOVE_ACTIVE', move: 'last' }) : null;
    case 'Escape':
      return hit({ type: 'CLOSE', reason: 'escape' });
    case 'Tab':
      return c.tabBehavior === 'accept' && c.hasActive ? hit({ type: 'SELECT_ACTIVE' }) : null;
    case 'ArrowLeft':
    case 'ArrowRight':
      return c.hasActive ? hit({ type: 'SET_ACTIVE', index: null }, false) : null;
    default:
      return null;
  }
}

function closedKey(k: KeyInfo): KeyDecision {
  if (k.key === 'ArrowDown') {
    return hit({ type: 'OPEN', reason: 'arrow', highlight: k.altKey ? 'none' : 'first' });
  }
  if (k.key === 'ArrowUp') return hit({ type: 'OPEN', reason: 'arrow', highlight: 'last' });
  return null;
}

function inputKey(k: KeyInfo, c: KeyContext): KeyDecision {
  const prevKey = c.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  // A read-only input cannot be edited, so the browser may give these keys another meaning
  // (history back in some WebKit builds). Consume them: nothing happens, nothing leaks.
  if (c.locked && (k.key === 'Backspace' || k.key === 'Delete')) return hit(null);
  if (k.key === 'Enter') {
    if (c.open && c.hasActive) return hit({ type: 'SELECT_ACTIVE' });
    const commits = c.delimiters.includes('Enter') && c.draft.trim() !== '';
    return commits ? hit({ type: 'COMMIT_DRAFT' }) : null;
  }
  // Tab as delimiter: accept the highlighted option if there is one, otherwise commit the draft.
  if (k.key === 'Tab' && c.delimiters.includes('Tab') && c.draft.trim() !== '') {
    return hit({ type: c.open && c.hasActive ? 'SELECT_ACTIVE' : 'COMMIT_DRAFT' });
  }
  if (c.open) {
    const opened = openKey(k, c);
    if (opened) return opened;
  } else if (k.key === 'Escape') {
    return c.draft === '' ? null : hit({ type: 'CLEAR_DRAFT' });
  } else {
    const closed = closedKey(k);
    if (closed) return closed;
  }
  if (k.key.length === 1 && !mod(k) && c.delimiters.includes(k.key)) {
    return hit(c.draft.trim() === '' ? null : { type: 'COMMIT_DRAFT' });
  }
  if (!c.locked && c.draft === '' && mod(k) && k.key.toLowerCase() === 'a' && c.hasTags) {
    return hit({ type: 'SELECT_CHIPS', mode: 'all' });
  }
  if (
    !c.locked &&
    c.draft === '' &&
    c.selectionCount > 0 &&
    (k.key === 'Backspace' || k.key === 'Delete')
  ) {
    return hit({ type: 'REMOVE_SELECTED' });
  }
  if (!c.locked && k.key === 'Backspace' && c.caretAtStart && c.draft === '' && c.hasTags) {
    return hit({ type: 'BACKSPACE_EMPTY' });
  }
  if (k.key === prevKey && c.caretAtStart && c.hasTags && !k.shiftKey) {
    return hit({ type: 'FOCUS_CHIP', target: 'last' });
  }
  return null;
}

/** Maps a key press to an action without touching the DOM. */
export function decideKey(k: KeyInfo, c: KeyContext): KeyDecision {
  if (k.isComposing || k.keyCode === IME_KEY_CODE) return null;
  if (
    k.key === 'Enter' &&
    c.sinceCompositionEnd < (c.imeEnterGuardMs ?? DEFAULTS.imeEnterGuardMs)
  ) {
    return hit(null);
  }
  for (const extension of c.extensions ?? []) {
    const decision = extension(k, c);
    if (decision) return decision;
  }
  return c.zone === 'chip' ? chipKey(k, c) : inputKey(k, c);
}
