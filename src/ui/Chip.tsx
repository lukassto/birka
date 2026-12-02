import type { ComponentType, ReactNode } from 'react';
import { createElement } from 'react';
import type { Tag } from '../core/types';
import { uiPart } from '../react/feature';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import type { PopupSlots } from './slots';
import { CrossIcon } from './icons';
import type { MoveButtonProps } from './MoveButton';
import { iconNode, titleWhenCut } from './slots';

export interface ChipRenderContext {
  index: number;
  selected: boolean;
  editing: boolean;
  remove: () => void;
  /** What `renderIcon` returned for this tag, wrapped and hidden from assistive technology. */
  icon: ReactNode;
  props: ReturnType<UseTagsInputReturn['getTagProps']>;
}

export interface ChipProps {
  tag: Tag;
  index: number;
  api: UseTagsInputReturn;
  className: string | undefined;
  /** Show buttons that move the tag, for people who cannot drag. */
  moveButtons?: boolean | undefined;
  render: ((tag: Tag, ctx: ChipRenderContext) => ReactNode) | undefined;
  renderIcon?: PopupSlots['renderIcon'];
}

export function Chip({
  tag,
  index,
  api,
  className,
  moveButtons,
  render,
  renderIcon,
}: ChipProps): ReactNode {
  const props = api.getTagProps(tag);
  const editing = api.state.editingId === tag.id;
  const remove = api.getRemoveProps(tag);
  // The buttons come with the `reorder` feature, so the base carries neither them nor their icons.
  const move =
    moveButtons === true && api.state.reorderable
      ? (uiPart(api.features, 'move') as ComponentType<MoveButtonProps> | undefined)
      : undefined;
  const drawn = iconNode(renderIcon, tag, 'tag');
  const icon = drawn !== null && (
    <span data-ti-icon="" aria-hidden="true">
      {drawn}
    </span>
  );
  if (render) {
    const selected = api.state.selection.includes(tag.id);
    return render(tag, {
      index,
      selected,
      editing,
      icon,
      props,
      remove: () => {
        api.removeTag(tag);
      },
    });
  }
  return (
    <li {...props} className={className}>
      {move && createElement(move, { api, tag, direction: 'earlier' })}
      {editing && <input data-ti-edit="" {...api.getEditInputProps(tag)} />}
      {icon}
      <span
        id={api.ids.tagLabel(tag.id)}
        data-ti-tag-label=""
        dir="auto"
        hidden={editing}
        onPointerEnter={titleWhenCut}
      >
        {tag.label}
      </span>
      {move && createElement(move, { api, tag, direction: 'later' })}
      <button type="button" data-ti-remove="" {...remove}>
        <CrossIcon />
      </button>
    </li>
  );
}
