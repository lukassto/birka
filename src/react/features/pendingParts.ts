import type { ComponentPropsWithRef, MouseEvent } from 'react';
import type { Tag } from '../../core/types';
import type { DataAttrs, GetterContext } from '../getters-context';

/** Props of a chip whose asynchronous validation is still running. It is not part of the value. */
export function pendingProps(c: GetterContext, tag: Tag): ComponentPropsWithRef<'li'> & DataAttrs {
  return { id: c.ids.tag(tag.id), 'aria-busy': true, 'data-pending': '', title: tag.description };
}

export function cancelPendingProps(c: GetterContext, tag: Tag): ComponentPropsWithRef<'button'> {
  return {
    type: 'button',
    tabIndex: -1,
    'aria-label': c.t('cancelValidation', { label: tag.label }),
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
    onClick: () => {
      c.dispatch({ type: 'CANCEL_PENDING', id: tag.id });
    },
  };
}
