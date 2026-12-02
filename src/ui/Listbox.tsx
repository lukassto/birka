'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useState } from 'react';
import type { SuggestionRow } from '../core/rows';
import { uiPart } from '../react/feature';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import type { RowsRenderer } from './GroupSection';
import { OptionItem } from './OptionItem';
import type { PopupSlots } from './slots';

export type { SuggestionRenderContext } from './slots';

export interface ListboxProps {
  api: UseTagsInputReturn;
  className: string | undefined;
  optionClassName: string | undefined;
  slots: PopupSlots;
  /** Rows to render. Defaults to all of them. A virtualiser passes its window. */
  rows?: readonly SuggestionRow[] | undefined;
  /**
   * Props of an inner list around the rows. A virtualiser pads it for the rows it leaves out,
   * so the listbox itself stays the element that scrolls.
   */
  inner?: (ComponentPropsWithRef<'ul'> & Record<`data-${string}`, string>) | undefined;
}

/**
 * The listbox with its options. Group headings and `role="group"` sections are drawn by the
 * `groups` feature from `birka/groups`. Without it no option has a group and the list is flat.
 */
export function Listbox({
  api,
  className,
  optionClassName,
  slots,
  rows,
  inner,
}: ListboxProps): ReactNode {
  // A closed list keeps the rows it closed with: the popup fades out with them still in it, and
  // the next list (after a selection, without the picked tag) must not flash up in the meantime.
  const { open, rows: current, popupStatus } = api.state;
  const [kept, setKept] = useState(current);
  const fading = !open && popupStatus === null;
  if (!fading && kept !== current) setKept(current);
  const all = rows ?? (fading ? kept : current);
  const grouped = uiPart(api.features, 'rows') as RowsRenderer | undefined;
  const items = grouped
    ? grouped({ rows: all, api, optionClassName, slots })
    : all.map(
        (row) =>
          row.kind === 'option' && (
            <OptionItem
              key={row.key}
              row={row}
              api={api}
              className={optionClassName}
              slots={slots}
            />
          ),
      );
  return (
    <ul data-ti-listbox="" className={className} {...api.getListboxProps()}>
      {inner ? (
        <li role="presentation" data-ti-window="">
          <ul role="presentation" {...inner}>
            {items}
          </ul>
        </li>
      ) : (
        items
      )}
    </ul>
  );
}
