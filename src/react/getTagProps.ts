import type { ChangeEvent, ComponentPropsWithRef, KeyboardEvent, MouseEvent } from 'react';
import { decideKey } from '../core/keymap';
import type { Tag } from '../core/types';
import type { DataAttrs, GetterContext } from './getters-context';
import { isRtl } from './rootOf';

type ChipProps = ComponentPropsWithRef<'li'> & DataAttrs;

function onChipKey(c: GetterContext, tag: Tag, e: KeyboardEvent<HTMLElement>): void {
  if (e.target !== e.currentTarget) return;
  const s = c.read();
  const decision = decideKey(
    {
      key: e.key,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      isComposing: e.nativeEvent.isComposing,
    },
    {
      zone: 'chip',
      chipId: tag.id,
      open: false,
      hasActive: false,
      draft: '',
      caretAtStart: false,
      selectionCount: s.selection.length,
      hasTags: s.tags.length > 0,
      dir: isRtl(e.currentTarget, c.dir) ? 'rtl' : 'ltr',
      delimiters: c.delimiters,
      tabBehavior: c.tabBehavior,
      editable: c.cfg.editable,
      sinceCompositionEnd: Infinity,
      locked: c.cfg.disabled || c.cfg.readOnly,
      extensions: c.keyExtensions,
      reorderable: c.cfg.reorderable === true,
      history: (c.cfg.historyLimit ?? 0) > 0,
    },
  );
  if (!decision) return;
  if (decision.preventDefault) e.preventDefault();
  const action = decision.action;
  if (!action) return;
  if (action.type === 'SELECT_CHIPS' && action.mode === 'toggle') {
    c.dispatch({ ...action, id: tag.id });
    return;
  }
  c.dispatch(action);
  if (action.type === 'COPY_SELECTION' && action.cut) {
    c.dispatch(
      s.selection.length > 0
        ? { type: 'REMOVE_SELECTED' }
        : { type: 'REMOVE', id: tag.id, source: 'delete' },
    );
  }
}

export function getTagProps(c: GetterContext, tag: Tag): ChipProps {
  const props = baseTagProps(c, tag);
  const index = c.state.tags.findIndex((t) => t.id === tag.id);
  for (const feature of c.features) Object.assign(props, feature.tagProps?.(c, tag, index));
  return props;
}

function baseTagProps(c: GetterContext, tag: Tag): ChipProps {
  const { state } = c;
  const rovingId = state.focus.zone === 'chip' ? state.focus.id : state.tags.at(-1)?.id;
  const selected = state.selection.includes(tag.id) || state.pendingDelete === tag.id;
  return {
    id: c.ids.tag(tag.id),
    tabIndex: rovingId === tag.id && !c.cfg.disabled ? 0 : -1,
    title: tag.description,
    'aria-labelledby': c.ids.tagLabel(tag.id),
    'aria-disabled': tag.disabled === true || c.cfg.disabled ? true : undefined,
    'data-tag': '',
    'data-tag-key': tag.id,
    'data-selected': selected ? '' : undefined,
    'data-focused': state.focus.zone === 'chip' && state.focus.id === tag.id ? '' : undefined,
    'data-editing': state.editing?.id === tag.id ? '' : undefined,
    'data-flash': state.flashId === tag.id ? '' : undefined,
    'data-created': tag.created === true ? '' : undefined,
    'data-disabled': tag.disabled === true ? '' : undefined,
    onKeyDown: (e) => {
      onChipKey(c, tag, e);
    },
    onFocus: (e) => {
      if (e.target === e.currentTarget)
        c.dispatch({ type: 'FOCUS_CHANGED', focus: { zone: 'chip', id: tag.id } });
    },
    onDoubleClick: () => {
      c.dispatch({ type: 'EDIT_START', id: tag.id });
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (e.ctrlKey || e.metaKey) c.dispatch({ type: 'SELECT_CHIPS', mode: 'toggle', id: tag.id });
    },
  };
}

export function getRemoveProps(c: GetterContext, tag: Tag): ComponentPropsWithRef<'button'> {
  return {
    type: 'button',
    tabIndex: -1,
    'aria-label': c.t('removeTag', { label: tag.label }),
    'aria-disabled': tag.disabled === true || c.cfg.disabled || c.cfg.readOnly ? true : undefined,
    // Safari does not focus buttons on click: keep focus where it is so the field does not blur.
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
    onClick: () => {
      c.dispatch({ type: 'REMOVE', id: tag.id, source: 'button' });
    },
  };
}

function focusAndSelect(el: HTMLInputElement | null): void {
  el?.focus();
  el?.select();
}

export function getEditInputProps(c: GetterContext, tag: Tag): ComponentPropsWithRef<'input'> {
  return {
    ref: focusAndSelect,
    type: 'text',
    value: c.state.editing?.id === tag.id ? c.state.editing.text : tag.label,
    'aria-label': tag.label,
    'aria-invalid': c.errorText === null ? undefined : true,
    autoComplete: 'off',
    spellCheck: false,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      c.dispatch({ type: 'EDIT_CHANGE', text: e.target.value });
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        c.dispatch({ type: 'EDIT_COMMIT', refocus: true });
      } else if (e.key === 'Escape') {
        e.preventDefault();
        c.dispatch({ type: 'EDIT_CANCEL' });
      }
    },
    onBlur: () => {
      c.dispatch({ type: 'EDIT_COMMIT', refocus: false });
    },
  };
}
