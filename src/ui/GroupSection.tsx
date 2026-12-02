import type { ReactNode } from 'react';
import type { RowSection, SuggestionRow } from '../core/rows';
import { toSections } from '../core/rows';
import type { SuggestionGroup } from '../core/types';
import {
  getGroupCountProps,
  getGroupHeadingProps,
  getGroupLabelProps,
  getGroupProps,
  groupCountText,
} from '../react/getGroupProps';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import { OptionItem } from './OptionItem';
import type { PopupSlots } from './slots';

interface GroupSectionProps {
  section: RowSection & { group: SuggestionGroup };
  api: UseTagsInputReturn;
  optionClassName: string | undefined;
  slots: PopupSlots;
}

/**
 * A group of options: `role="group"` named by its heading. The outer `<li>` and the heading are
 * presentational, so the listbox still owns only groups and options. A custom heading has
 * unknown content, so the group is then named by `aria-label` from the group's label.
 */
function GroupSection({ section, api, optionClassName, slots }: GroupSectionProps): ReactNode {
  const { group, heading, options } = section;
  const custom = slots.renderGroupHeading;
  const count = slots.showGroupCounts === true;
  const countText = groupCountText(api, group);
  return (
    <li role="presentation" data-ti-group-item="">
      <ul {...getGroupProps(api, group, { heading: heading && !custom, count })}>
        {heading && (
          <li {...getGroupHeadingProps()}>
            {custom ? (
              custom(group, { countText })
            ) : (
              <>
                <span dir="auto" {...getGroupLabelProps(api, group)}>
                  {group.label}
                </span>
                {count && <span {...getGroupCountProps(api, group)}>{countText}</span>}
              </>
            )}
          </li>
        )}
        {options.map((row) => (
          <OptionItem key={row.key} row={row} api={api} className={optionClassName} slots={slots} />
        ))}
      </ul>
    </li>
  );
}

/** What the listbox hands to the part that renders its rows. */
interface RowsRenderProps {
  rows: readonly SuggestionRow[];
  api: UseTagsInputReturn;
  optionClassName: string | undefined;
  slots: PopupSlots;
}
export type RowsRenderer = (props: RowsRenderProps) => ReactNode;

/** The rows of a listbox: ungrouped options directly, grouped ones inside `role="group"` sections. */
export const renderGroupedRows: RowsRenderer = ({ rows, api, optionClassName, slots }) =>
  toSections(rows).map((section) => {
    const { group } = section;
    if (group) {
      return (
        <GroupSection
          key={section.key}
          section={{ ...section, group }}
          api={api}
          optionClassName={optionClassName}
          slots={slots}
        />
      );
    }
    return section.options.map((row) => (
      <OptionItem key={row.key} row={row} api={api} className={optionClassName} slots={slots} />
    ));
  });
