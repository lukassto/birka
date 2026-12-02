import type { ReactNode } from 'react';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import type { PopupSlots } from './slots';

/**
 * The loading, error and empty row of the popup. Visual only: the live region announces the
 * catalog text, so custom content must not hold anything a screen reader user needs or can focus.
 */
export function PopupStatus({
  api,
  slots,
}: {
  api: UseTagsInputReturn;
  slots: PopupSlots;
}): ReactNode {
  const { popupStatus, popupStatusText: text, draft } = api.state;
  const render =
    popupStatus === 'empty'
      ? slots.renderEmpty
      : popupStatus === 'loading'
        ? slots.renderLoading
        : undefined;
  return (
    <div {...api.getPopupStatusProps()} data-ti-custom={render ? '' : undefined}>
      {render ? render({ query: draft.trim(), text }) : text}
    </div>
  );
}
