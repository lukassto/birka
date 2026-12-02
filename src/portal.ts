import type { Feature } from './react/feature';
import { PortalPopup } from './ui/PortalPopup';

/**
 * Renders the popup in the top layer or in a container, so no `overflow` or stacking context
 * clips it. Register it and set the `portal` prop of `TagsInput`.
 */
export const portal: Feature = { name: 'portal', ui: { popup: PortalPopup } };

export type { PortalContainer, PortalTarget } from './ui/Popup';
