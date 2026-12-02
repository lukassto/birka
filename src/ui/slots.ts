import type { PointerEvent, ReactNode } from 'react';
import type { Option, SuggestionGroup, Tag } from '../core/types';
import type { UseTagsInputReturn } from '../react/useTagsInput';

export interface SuggestionRenderContext {
  active: boolean;
  selected: boolean;
  /** The label with `<mark data-match>` around the matched ranges. Place it inside rich content. */
  highlight: ReactNode;
  query: string;
  /** What `renderIcon` returned for this option, already wrapped and hidden from assistive technology. */
  icon: ReactNode;
  group: SuggestionGroup | null;
  props: ReturnType<UseTagsInputReturn['getOptionProps']>;
}

export interface IconRenderContext {
  /** Where the icon is shown. One function serves both, so a tag looks like its suggestion. */
  slot: 'suggestion' | 'tag';
}

export interface GroupHeadingRenderContext {
  /** "3 suggestions", or "3 of 12" when a limit cut the group. From the message catalog. */
  countText: string;
}

export interface StatusRenderContext {
  /** The trimmed draft text. */
  query: string;
  /** The catalog text for this state, which is also what the live region announces. */
  text: string;
}

/** Render props of the popup. All are optional and all return React nodes, never HTML strings. */
export interface PopupSlots {
  renderSuggestion?: ((option: Option, ctx: SuggestionRenderContext) => ReactNode) | undefined;
  renderIcon?: ((tag: Tag, ctx: IconRenderContext) => ReactNode) | undefined;
  renderGroupHeading?:
    ((group: SuggestionGroup, ctx: GroupHeadingRenderContext) => ReactNode) | undefined;
  renderEmpty?: ((ctx: StatusRenderContext) => ReactNode) | undefined;
  renderLoading?: ((ctx: StatusRenderContext) => ReactNode) | undefined;
  showGroupCounts?: boolean | undefined;
}

/**
 * Pointer handler for text that CSS may cut off with an ellipsis: the full text becomes the
 * `title` only while it is really cut. A permanent title would repeat every label as a tooltip
 * and as an accessible description.
 */
export function titleWhenCut(e: PointerEvent<HTMLElement>): void {
  const el = e.currentTarget;
  if (el.scrollWidth > el.clientWidth) el.title = el.textContent;
  else el.removeAttribute('title');
}

/** Decorative icon or avatar. The label next to it carries the name. */
export function iconNode(
  render: PopupSlots['renderIcon'],
  tag: Tag,
  slot: IconRenderContext['slot'],
): ReactNode {
  const icon = render?.(tag, { slot });
  return icon === undefined || icon === null || icon === false ? null : icon;
}
