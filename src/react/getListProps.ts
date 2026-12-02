import type { ComponentPropsWithRef, FocusEvent, MouseEvent } from 'react';
import type { Option } from '../core/types';
import type { DataAttrs, GetterContext } from './getters-context';
import { onRootBlur, onRootFocus } from './getInputProps';

/** Duck typed: an element of an iframe is not an instance of this window's `HTMLElement`. */
const isInteractive = (el: EventTarget): boolean => {
  const { closest } = el as Partial<Element>;
  return (
    typeof closest === 'function' &&
    closest.call(el, 'input,button,[role="option"],[data-tag]') !== null
  );
};

export function getRootProps(c: GetterContext): ComponentPropsWithRef<'div'> & DataAttrs {
  const { state } = c;
  return {
    ref: c.rootRef,
    id: c.ids.root,
    dir: c.dir,
    'data-ti-root': '',
    'data-state': c.open ? 'open' : 'closed',
    'data-disabled': c.cfg.disabled ? '' : undefined,
    'data-readonly': c.cfg.readOnly ? '' : undefined,
    'data-invalid': c.invalid || c.errorText !== null ? '' : undefined,
    'data-loading': c.isLoading ? '' : undefined,
    'data-max-reached': c.limitReached ? '' : undefined,
    'data-has-tags': state.tags.length > 0 ? '' : undefined,
    onBlur: (e: FocusEvent<HTMLElement>) => {
      onRootBlur(c, e);
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      onRootFocus(c, e);
    },
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      if (isInteractive(e.target)) return;
      e.preventDefault();
      c.inputRef.current?.focus();
    },
  };
}

export function getLabelProps(c: GetterContext): ComponentPropsWithRef<'label'> {
  return { id: c.ids.label, htmlFor: c.ids.input };
}

export function getTagListProps(c: GetterContext): ComponentPropsWithRef<'ul'> {
  return { id: c.ids.tagList, 'aria-label': c.t('tagsLabel') };
}

export function getListboxProps(c: GetterContext): ComponentPropsWithRef<'ul'> {
  return {
    id: c.ids.listbox,
    role: 'listbox',
    'aria-multiselectable': true,
    'aria-label': c.ariaLabel ?? c.t('suggestionsLabel'),
    'aria-busy': c.isLoading ? true : undefined,
    hidden: !c.open,
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
  };
}

/**
 * Which parts of an option exist as separate elements. With `description`, an element with the
 * id `ids.optionDescription(index)` holds the description and the option points at it with
 * `aria-describedby`. Hide that element from the name with `aria-hidden`, or it is read twice.
 */
export interface OptionParts {
  description?: boolean;
}

export function getOptionProps(
  c: GetterContext,
  option: Option,
  index: number,
  parts: OptionParts = {},
): ComponentPropsWithRef<'li'> & DataAttrs {
  const described = parts.description === true && option.tag.description !== undefined;
  return {
    id: c.ids.option(index),
    role: 'option',
    'aria-describedby': described ? c.ids.optionDescription(index) : undefined,
    'aria-selected': option.selected,
    'aria-posinset': index + 1,
    'aria-setsize': c.options.length,
    'aria-disabled': option.tag.disabled === true ? true : undefined,
    'data-option': '',
    'data-active': c.activeIndex === index ? '' : undefined,
    'data-selected': option.selected ? '' : undefined,
    'data-create': option.kind === 'create' ? '' : undefined,
    'data-recent': option.recent === true ? '' : undefined,
    onClick: () => {
      c.dispatch({ type: 'SELECT_OPTION', index });
    },
    onMouseMove: () => {
      if (c.activeIndex !== index && option.tag.disabled !== true)
        c.dispatch({ type: 'SET_ACTIVE', index });
    },
  };
}

export function getErrorProps(c: GetterContext): ComponentPropsWithRef<'div'> {
  return { id: c.ids.error, hidden: c.errorText === null };
}

export function getStatusProps(c: GetterContext): ComponentPropsWithRef<'div'> {
  return { id: c.ids.status, role: 'status', 'aria-live': 'polite', 'aria-atomic': true };
}

export function getPopupProps(c: GetterContext): ComponentPropsWithRef<'div'> & DataAttrs {
  return {
    ref: c.popupRef,
    'data-ti-popup': '',
    hidden: !c.popupVisible,
    'data-state': c.open ? 'open' : 'closed',
  };
}

/** Visual loading, error and empty row. Hidden from AT: the live region carries the same text. */
export function getPopupStatusProps(c: GetterContext): ComponentPropsWithRef<'div'> & DataAttrs {
  return {
    'data-ti-popup-status': c.popupStatus ?? undefined,
    hidden: c.popupStatus === null,
    'aria-hidden': true,
  };
}

export function getLimitProps(c: GetterContext): ComponentPropsWithRef<'span'> {
  return { id: c.ids.limit, hidden: !c.limitReached };
}
