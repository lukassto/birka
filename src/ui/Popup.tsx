'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { warn } from '../core/dev';
import type { UseTagsInputReturn } from '../react/useTagsInput';

type Container = Element | DocumentFragment;
export type PortalContainer = Container | null | (() => Container | null);

/**
 * Where the popup is rendered, with the `portal` feature from `birka/portal`. `true` shows it in
 * the top layer (Popover API) without moving it in the DOM. An element, a function or
 * `{ container }` renders it into that container.
 */
export type PortalTarget = boolean | PortalContainer | { container: PortalContainer };

export interface PopupProps {
  api: UseTagsInputReturn;
  portal: PortalTarget | undefined;
  children?: ReactNode;
}

/** The popup element in place, right after the field. The stylesheet positions it. */
export function Popup({ api, portal, children }: PopupProps): ReactNode {
  const wanted = portal !== undefined && portal !== false && portal !== null;
  useEffect(() => {
    if (wanted)
      warn('The `portal` prop needs `features={[portal]}`, imported from "birka/portal".');
  }, [wanted]);
  return <div {...api.getPopupProps()}>{children}</div>;
}
