import { arrangeGroups, groupMessages } from './core/groups';
import type { Feature } from './react/feature';
import { renderGroupedRows } from './ui/GroupSection';

/**
 * Suggestions under group headings. Register it and give tags a `group`, or set `groups`,
 * `getGroup` and `maxPerGroup`. Without it the list is flat and those options do nothing.
 */
export const groups: Feature = {
  name: 'groups',
  arrange: arrangeGroups,
  messages: groupMessages,
  ui: { rows: renderGroupedRows },
};

export { arrangeGroups, groupOptions } from './core/groups';
export type { Arrange, GroupFn, GroupLike, GroupingConfig, GroupingOptions } from './core/groups';
export { toSections } from './core/rows';
export type { HeadingRow, OptionRow, RowSection, SuggestionRow } from './core/rows';
export {
  getGroupCountProps,
  getGroupHeadingProps,
  getGroupLabelProps,
  getGroupProps,
  groupCountText,
} from './react/getGroupProps';
export type { GroupApi, GroupPropsOptions } from './react/getGroupProps';
