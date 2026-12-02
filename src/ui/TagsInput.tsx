'use client';

import type { ComponentType, CSSProperties, ReactElement, ReactNode, Ref } from 'react';
import { createElement, forwardRef, useImperativeHandle } from 'react';
import * as DEFAULTS from '../core/defaults';
import type { Option, Tag, TagLike } from '../core/types';
import { uiPart } from '../react/feature';
import type { TagsInputHandle, TagsInputOptions } from '../react/types';
import { useTagsInput } from '../react/useTagsInput';
import type { ChipRenderContext } from './Chip';
import { Chip } from './Chip';
import { CrossIcon } from './icons';
import type { ListboxProps, SuggestionRenderContext } from './Listbox';
import { Listbox } from './Listbox';
import type { PopupProps, PortalTarget } from './Popup';
import { Popup } from './Popup';
import { PopupStatus } from './PopupStatus';
import type { PopupSlots } from './slots';

export type Slot =
  'root' | 'label' | 'field' | 'tags' | 'tag' | 'input' | 'listbox' | 'option' | 'error';

export interface TagsInputProps<T extends TagLike = string> extends TagsInputOptions<T> {
  /** Visible label. Without it, pass `aria-label` or `aria-labelledby`. */
  label?: ReactNode;
  autoFocus?: boolean;
  className?: string;
  style?: CSSProperties;
  classNames?: Partial<Record<Slot, string>>;
  /** With `reorderable`: buttons on each tag that move it, the alternative to dragging. */
  moveButtons?: boolean;
  renderTag?: (tag: Tag, ctx: ChipRenderContext) => ReactNode;
  renderSuggestion?: (option: Option, ctx: SuggestionRenderContext) => ReactNode;
  /** Icon or avatar of a tag, shown in its suggestion and in its chip. Decorative. */
  renderIcon?: PopupSlots['renderIcon'];
  renderGroupHeading?: PopupSlots['renderGroupHeading'];
  /** Content of the popup row when nothing matches. Visual only, the live region announces `noResults`. */
  renderEmpty?: PopupSlots['renderEmpty'];
  /** Content of the popup row while suggestions load. Visual only. */
  renderLoading?: PopupSlots['renderLoading'];
  /** Show how many options a group lists, as part of its heading and its name. */
  showGroupCounts?: boolean;
  /** Shows the popup in the top layer (`true`) or renders it into a container. Needs the `portal` feature. */
  portal?: PortalTarget;
  /** Replaces the list of the popup, for example with `VirtualListbox` from `birka/virtual`. */
  listbox?: ComponentType<ListboxProps>;
}

function TagsInputInner<T extends TagLike>(
  {
    label,
    autoFocus,
    className,
    style,
    classNames = {},
    renderTag,
    renderSuggestion,
    renderIcon,
    renderGroupHeading,
    renderEmpty,
    renderLoading,
    showGroupCounts = DEFAULTS.showGroupCounts,
    moveButtons,
    portal,
    listbox: ListboxPart = Listbox,
    ...options
  }: TagsInputProps<T>,
  ref: Ref<TagsInputHandle>,
): ReactElement {
  const api = useTagsInput<T>(options);
  // The `portal` feature brings its own popup. `createElement`, because the part is a lookup.
  const popupPart = (uiPart(api.features, 'popup') ?? Popup) as ComponentType<PopupProps>;
  useImperativeHandle(ref, () => api.handle, [api.handle]);
  const { state } = api;
  const slots: PopupSlots = {
    renderSuggestion,
    renderIcon,
    renderGroupHeading,
    renderEmpty,
    renderLoading,
    showGroupCounts,
  };
  const root = api.getRootProps();
  return (
    <div
      {...root}
      className={[className, classNames.root].filter(Boolean).join(' ') || undefined}
      style={style}
    >
      {label !== undefined && (
        <label data-ti-label="" className={classNames.label} {...api.getLabelProps()}>
          {label}
        </label>
      )}
      <div data-ti-box="">
        <div data-ti-field="" className={classNames.field}>
          <ul data-ti-tags="" className={classNames.tags} {...api.getTagListProps()}>
            {state.tags.map((tag, index) => (
              <Chip
                key={tag.id}
                tag={tag}
                index={index}
                api={api}
                className={classNames.tag}
                moveButtons={moveButtons}
                render={renderTag}
                renderIcon={renderIcon}
              />
            ))}
            {state.pending.map((tag) => (
              <li key={`pending:${tag.id}`} {...api.getPendingProps(tag)}>
                <span data-ti-tag-label="" dir="auto">
                  {tag.label}
                </span>
                <button type="button" data-ti-remove="" {...api.getCancelPendingProps(tag)}>
                  <CrossIcon />
                </button>
              </li>
            ))}
          </ul>
          <input
            data-ti-input=""
            className={classNames.input}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- explicit opt-in prop
            autoFocus={autoFocus}
            {...api.getInputProps()}
          />
          {state.limitText !== null && (
            <span data-ti-limit="" {...api.getLimitProps()}>
              {state.limitText}
            </span>
          )}
        </div>
        {createElement(
          popupPart,
          { api, portal },
          <ListboxPart
            api={api}
            className={classNames.listbox}
            optionClassName={classNames.option}
            slots={slots}
          />,
          <PopupStatus api={api} slots={slots} />,
        )}
      </div>
      <div data-ti-error="" className={classNames.error} {...api.getErrorProps()}>
        {state.error}
      </div>
      {state.reorderable && <span {...api.getReorderHintProps()}>{api.t('reorderHint')}</span>}
      <div data-ti-sr="" {...api.getStatusProps()}>
        {state.status}
      </div>
      {api.hiddenInputs.map((h, i) => (
        <input
          key={`${h.name}-${String(i)}`}
          type="hidden"
          name={h.name}
          value={h.value}
          form={h.form}
        />
      ))}
    </div>
  );
}

type TagsInputComponent = <T extends TagLike = string>(
  props: TagsInputProps<T> & { ref?: Ref<TagsInputHandle> },
) => ReactElement;

/** Styled, accessible tags input. Import `birka/styles.css` for the default look. */
export const TagsInput = forwardRef(TagsInputInner) as TagsInputComponent;
