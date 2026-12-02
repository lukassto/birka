import type { ReactNode } from 'react';
import type { OptionRow } from '../core/rows';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import { Highlight } from './Highlight';
import type { PopupSlots } from './slots';
import { iconNode, titleWhenCut } from './slots';

export interface OptionItemProps {
  row: OptionRow;
  api: UseTagsInputReturn;
  className: string | undefined;
  slots: PopupSlots;
}

const PLACEHOLDER = '\u0000';

function CreateContent({ label, api }: { label: string; api: UseTagsInputReturn }): ReactNode {
  // Isolate the typed text so quotes and punctuation stay put in right-to-left pages.
  const [before = '', after = ''] = api.t('createOption', { text: PLACEHOLDER }).split(PLACEHOLDER);
  return (
    <span data-ti-option-label="" onPointerEnter={titleWhenCut}>
      {before}
      <bdi>{label}</bdi>
      {after}
    </span>
  );
}

/**
 * One option. Its name comes from its content, so what is visible is what is announced. In the
 * default layout the description is taken out of the name with `aria-hidden` and attached with
 * `aria-describedby` instead: the name stays short ("Ada Lovelace, 2 of 8") and the description
 * follows it. A custom renderer owns its content, so nothing is hidden or attached for it.
 */
export function OptionItem({ row, api, className, slots }: OptionItemProps): ReactNode {
  const { option, index } = row;
  const { tag } = option;
  const isCreate = option.kind === 'create';
  const custom = slots.renderSuggestion;
  const icon = isCreate ? null : iconNode(slots.renderIcon, tag, 'suggestion');
  const iconSlot = icon !== null && (
    <span data-ti-icon="" aria-hidden="true">
      {icon}
    </span>
  );
  const highlight = <Highlight text={tag.label} ranges={option.match?.ranges ?? []} />;
  const props = api.getOptionProps(option, index, { description: !custom && !isCreate });
  if (custom) {
    return (
      <li className={className} {...props}>
        {custom(option, {
          active: api.state.activeIndex === index,
          selected: option.selected,
          highlight,
          query: api.state.draft,
          icon: iconSlot,
          group: row.group,
          props,
        })}
      </li>
    );
  }
  if (isCreate) {
    return (
      <li className={className} {...props}>
        <CreateContent label={tag.label} api={api} />
      </li>
    );
  }
  return (
    <li className={className} {...props}>
      {iconSlot}
      <span data-ti-option-text="">
        <span data-ti-option-label="" dir="auto" onPointerEnter={titleWhenCut}>
          {highlight}
        </span>
        {tag.description !== undefined && (
          <span
            id={api.ids.optionDescription(index)}
            data-ti-description=""
            aria-hidden="true"
            dir="auto"
            onPointerEnter={titleWhenCut}
          >
            {tag.description}
          </span>
        )}
      </span>
    </li>
  );
}
