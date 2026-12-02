'use client';

import type { ReactNode } from 'react';
import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { warn } from '../core/dev';
import { useIsoLayoutEffect } from '../react/useLatest';
import { hasPopover, useTopLayer } from '../react/usePopupLayer';
import { usePopupPosition } from '../react/usePopupPosition';
import type { PopupProps, PortalContainer, PortalTarget } from './Popup';
import { copyTheme } from './tokens';

type Container = Element | DocumentFragment;

interface Layer {
  container: Container | null;
  /** The popup is placed by script instead of by the stylesheet. */
  scripted: boolean;
}

/** As a spread: the types of React 18 do not know the attribute, its DOM passes it through. */
const TOP_LAYER: Record<string, string> = { popover: 'manual' };

const INLINE: Layer = { container: null, scripted: false };

function wanted(portal: PortalTarget | undefined): PortalContainer | undefined {
  if (portal === undefined || portal === null || typeof portal === 'boolean') return undefined;
  return typeof portal === 'object' && 'container' in portal ? portal.container : portal;
}

/** Decides after mount, so server and first client render agree. */
function resolveLayer(portal: PortalTarget | undefined, origin: HTMLElement): Layer {
  if (portal === undefined || portal === false || portal === null) return INLINE;
  // Placed by script in every engine: CSS anchor positioning in the top layer is not reliable
  // yet for transformed anchors and right-to-left fields (Firefox 147).
  if (portal === true && hasPopover(origin)) return { container: null, scripted: true };
  const given = wanted(portal);
  const root = origin.getRootNode();
  // Without the Popover API the popup moves to the end of its own tree, where ids still resolve.
  const fallback = 'body' in root ? (root as Document).body : (root as ShadowRoot);
  const container = (typeof given === 'function' ? given() : given) ?? fallback;
  if (container.getRootNode() !== root)
    warn(
      'The `portal` container is in another document or shadow tree than the input, so `aria-controls` and `aria-activedescendant` cannot reach the list.',
    );
  return { container, scripted: true };
}

/** The popup element: in place, in the top layer, or in a portal container. */
export function PortalPopup({ api, portal, children }: PopupProps): ReactNode {
  const props = api.getPopupProps();
  const visible = props.hidden !== true;
  const origin = useRef<HTMLSpanElement | null>(null);
  const holder = useRef<HTMLDivElement | null>(null);
  const [layer, setLayer] = useState<Layer>(INLINE);
  // The popup is the only child of the holder, or follows the origin marker when it is in place.
  const getPopup = useCallback(() => {
    const element = holder.current?.firstElementChild ?? origin.current?.nextElementSibling;
    return element?.hasAttribute('data-ti-popup') === true ? (element as HTMLElement) : null;
  }, []);
  const getAnchor = useCallback(
    () => origin.current?.parentElement?.querySelector('[data-ti-field]') ?? null,
    [],
  );

  useIsoLayoutEffect(() => {
    if (!origin.current) return;
    const next = resolveLayer(portal, origin.current);
    setLayer((prev) =>
      prev.container === next.container && prev.scripted === next.scripted ? prev : next,
    );
  }, [portal, visible]);
  useIsoLayoutEffect(() => {
    const root = origin.current?.closest('[data-ti-root]');
    if (visible && root && holder.current) copyTheme(root, holder.current);
  }, [visible, layer]);
  useTopLayer(getPopup, portal === true && layer.container === null, visible);
  usePopupPosition({ active: visible && layer.scripted, getPopup, getAnchor });

  const element = (
    <div {...props} {...(portal === true && layer.container === null ? TOP_LAYER : undefined)}>
      {children}
    </div>
  );
  return (
    <>
      <span ref={origin} data-ti-portal-origin="" hidden />
      {layer.container
        ? createPortal(
            <div ref={holder} data-ti-portal="">
              {element}
            </div>,
            layer.container,
          )
        : element}
    </>
  );
}
