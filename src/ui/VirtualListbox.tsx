'use client';

import type { ReactNode } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import { useVirtualList } from '../react/useVirtualList';
import type { ListboxProps } from './Listbox';
import { Listbox } from './Listbox';

const ROWS = '[role="option"], [data-ti-group-heading]';
const rowElements = (list: HTMLElement): ArrayLike<Element> => list.querySelectorAll(ROWS);

/**
 * The element that scrolls the rows. With the stylesheet of the library that is the listbox. A
 * custom stylesheet may scroll the popup around it instead, which is found the same way.
 */
function scrollerOf(list: HTMLElement | null): HTMLElement | null {
  const listbox = list?.closest<HTMLElement>('[role="listbox"]');
  const popup = list?.closest<HTMLElement>('[data-ti-popup]');
  if (!listbox) return popup ?? list?.parentElement ?? null;
  const overflow = getComputedStyle(listbox).overflowY;
  return overflow === 'auto' || overflow === 'scroll' ? listbox : (popup ?? listbox);
}

/**
 * A listbox that renders only the rows around the visible area, for lists of many thousand
 * options. Pass it to `TagsInput` as `listbox`. It renders through the regular listbox, so
 * options, group headings and render props look and behave the same.
 */
export function VirtualListbox({ api, ...rest }: ListboxProps): ReactNode {
  const list = useRef<HTMLElement | null>(null);
  const { rows, activeIndex, open, draft } = api.state;
  const activeRow = useMemo(
    () =>
      activeIndex === null
        ? null
        : rows.findIndex((row) => row.kind === 'option' && row.index === activeIndex),
    [rows, activeIndex],
  );
  const getScrollElement = useCallback(() => scrollerOf(list.current), []);
  const virtual = useVirtualList({
    rows,
    activeRow: activeRow === -1 ? null : activeRow,
    enabled: open,
    getScrollElement,
    getRowElements: rowElements,
    resetKey: draft.trim(),
  });
  const { listRef } = virtual;
  const setList = useCallback(
    (element: HTMLUListElement | null) => {
      list.current = element;
      listRef(element);
    },
    [listRef],
  );
  const pinned = new Map(
    virtual.items.flatMap((item) =>
      item.row.kind === 'option' && item.style.position !== undefined
        ? [[item.row.index, item.style] as const]
        : [],
    ),
  );
  const windowed: typeof api = {
    ...api,
    getOptionProps: (option, index, parts) => {
      const style = pinned.get(index);
      const props = api.getOptionProps(option, index, parts);
      return style ? { ...props, style, 'data-ti-pinned': '' } : props;
    },
  };
  return (
    <Listbox
      api={windowed}
      {...rest}
      rows={virtual.items.map((item) => item.row)}
      inner={{ ref: setList, style: virtual.listStyle, 'data-ti-virtual': '' }}
    />
  );
}
