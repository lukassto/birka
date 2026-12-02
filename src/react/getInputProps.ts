import type {
  ChangeEvent,
  ClipboardEvent,
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
} from 'react';
import { PASTE_BREAKS } from '../core/config';
import * as DEFAULTS from '../core/defaults';
import type { KeyContext } from '../core/keymap';
import { decideKey } from '../core/keymap';
import { hasDelimiter, splitByDelimiters } from '../core/split';
import type { GetterContext } from './getters-context';
import { isRtl } from './rootOf';

function keyContext(c: GetterContext, el: HTMLInputElement): KeyContext {
  const s = c.read();
  return {
    zone: 'input',
    open: c.open,
    hasActive: c.activeIndex !== null,
    draft: s.draft,
    caretAtStart: el.selectionStart === 0 && el.selectionEnd === 0,
    selectionCount: s.selection.length,
    hasTags: s.tags.length > 0,
    dir: isRtl(el, c.dir) ? 'rtl' : 'ltr',
    delimiters: c.delimiters,
    tabBehavior: c.tabBehavior,
    editable: false,
    sinceCompositionEnd: Date.now() - c.compositionEndAt.current,
    locked: c.cfg.disabled || c.cfg.readOnly,
    extensions: c.keyExtensions,
    history: (c.cfg.historyLimit ?? 0) > 0,
  };
}

function onKeyDown(c: GetterContext, e: KeyboardEvent<HTMLInputElement>): void {
  const n = e.nativeEvent;
  const decision = decideKey(
    {
      key: e.key,
      // keyCode 229 is the only reliable IME marker in some browsers.
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      keyCode: e.keyCode,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      isComposing: n.isComposing,
    },
    keyContext(c, e.currentTarget),
  );
  if (!decision) return;
  if (decision.preventDefault) e.preventDefault();
  if (decision.action) c.dispatch(decision.action);
}

function onPaste(c: GetterContext, e: ClipboardEvent<HTMLInputElement>): void {
  if (!c.pasteSplit) {
    c.literalInput.current = true;
    return;
  }
  if (c.cfg.disabled || c.cfg.readOnly) return;
  const text = e.clipboardData.getData('text');
  const chars = c.cfg.delimiters;
  const quote = c.pasteQuote;
  const quoted = quote !== undefined && text.trimStart().startsWith(quote);
  if (!quoted && !hasDelimiter(text, [...chars, ...PASTE_BREAKS])) return;
  e.preventDefault();
  const pieces = splitByDelimiters(text, { delimiters: chars, breaks: true, quote });
  const draft = c.read().draft.trim();
  c.dispatch({
    type: 'COMMIT_MANY',
    texts: draft === '' ? pieces : [draft, ...pieces],
    source: 'paste',
  });
}

export function getInputProps(c: GetterContext): ComponentPropsWithRef<'input'> {
  const { state } = c;
  const active = c.open && c.activeIndex !== null ? c.ids.option(c.activeIndex) : undefined;
  const describedBy = [
    c.errorText ? c.ids.error : undefined,
    c.limitReached ? c.ids.limit : undefined,
    c.ariaDescribedby,
  ]
    .filter(Boolean)
    .join(' ');
  return {
    ref: c.inputRef,
    id: c.ids.input,
    type: 'text',
    role: 'combobox',
    value: state.draft,
    'aria-expanded': c.open,
    'aria-controls': c.ids.listbox,
    'aria-autocomplete': 'list',
    'aria-haspopup': 'listbox',
    'aria-activedescendant': active,
    'aria-invalid': c.invalid || c.errorText !== null ? true : undefined,
    'aria-describedby': describedBy === '' ? undefined : describedBy,
    'aria-required': c.required ? true : undefined,
    'aria-readonly': c.cfg.readOnly ? true : undefined,
    'aria-label': c.ariaLabel,
    'aria-labelledby': c.ariaLabelledby,
    form: c.form,
    disabled: c.cfg.disabled,
    readOnly: c.cfg.readOnly || c.limitReached,
    placeholder: state.tags.length === 0 ? c.placeholder : undefined,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    spellCheck: false,
    enterKeyHint: DEFAULTS.enterKeyHint,
    dir: c.dir === 'auto' ? 'auto' : undefined,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const literal = c.literalInput.current;
      c.literalInput.current = false;
      c.dispatch({ type: 'INPUT', text: e.target.value, literal });
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown(c, e);
    },
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
      onPaste(c, e);
    },
    onCompositionStart: () => {
      c.dispatch({ type: 'COMPOSE_START' });
    },
    onCompositionEnd: () => {
      c.compositionEndAt.current = Date.now();
      c.dispatch({ type: 'COMPOSE_END' });
    },
    onFocus: () => {
      c.dispatch({ type: 'FOCUS_CHANGED', focus: { zone: 'input' } });
      if (c.openOnFocus && !c.read().open)
        c.dispatch({ type: 'OPEN', reason: 'focus', highlight: 'none' });
    },
  };
}

/** The root or the popup contains the node. A portal renders the popup outside of the root. */
function isInside(c: GetterContext, node: EventTarget | null): boolean {
  if (!isNode(node)) return false;
  return c.rootRef.current?.contains(node) === true || c.popupRef.current?.contains(node) === true;
}

/** Nodes of an iframe are not instances of this window's `Node`. */
const isNode = (value: EventTarget | null): value is Node =>
  value !== null && typeof (value as Partial<Node>).nodeType === 'number';

/** Focus leaving the whole component (focus moving between chip, input and popup is ignored). */
export function onRootBlur(c: GetterContext, e: FocusEvent<HTMLElement>): void {
  if (isInside(c, e.relatedTarget)) return;
  c.dispatch({ type: 'BLUR' });
  c.onBlur?.();
}

export function onRootFocus(c: GetterContext, e: FocusEvent<HTMLElement>): void {
  if (isInside(c, e.relatedTarget)) return;
  c.onFocus?.();
}
