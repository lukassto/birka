import type { ComponentPropsWithRef, MouseEvent } from 'react';
import type { Tag } from '../../core/types';
import type { GetterContext } from '../getters-context';

/** A button that moves a tag one place, the single-pointer alternative to dragging. */
export function moveProps(
  c: GetterContext,
  tag: Tag,
  direction: 'earlier' | 'later',
): ComponentPropsWithRef<'button'> {
  const index = c.state.tags.findIndex((t) => t.id === tag.id);
  const edge = direction === 'earlier' ? index <= 0 : index >= c.state.tags.length - 1;
  return {
    type: 'button',
    tabIndex: -1,
    'aria-label': c.t(direction === 'earlier' ? 'moveTagEarlier' : 'moveTagLater', {
      label: tag.label,
    }),
    'aria-disabled': edge || c.cfg.disabled || c.cfg.readOnly ? true : undefined,
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
    onClick: () => {
      c.dispatch({ type: 'MOVE_TAG', id: tag.id, to: direction === 'earlier' ? 'prev' : 'next' });
    },
  };
}

/** The visually hidden instruction a movable tag points at with `aria-describedby`. */
export function hintProps(c: GetterContext): ComponentPropsWithRef<'span'> {
  return { id: c.ids.hint, hidden: true };
}
